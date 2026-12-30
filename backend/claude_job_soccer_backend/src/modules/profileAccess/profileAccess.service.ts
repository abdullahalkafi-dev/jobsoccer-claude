import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import { toMiniProfile } from "../../shared/util/guestView";
import { AdminVerification } from "../adminVerification/adminVerification.model";
import { FriendList } from "../friendlist/friendlist.model";
import { Job } from "../job/job.model";
import { JobApply } from "../jobApply/jobApply.model";
import { UserType } from "../user/user.interface";
import { User } from "../user/user.model";

/**
 * Who may see a candidate's full profile (client, 2026-12-20: "you only can see a candidate's profile
 * when you have the access granted"):
 *  - the candidate and admins;
 *  - a person the candidate is connected with through an accepted access request;
 *  - an employer the candidate applied to, as long as the application is not withdrawn.
 * Everyone else, signed in or not, gets the mini profile. One rule for every route that returns
 * candidate data, so nothing stays open in one place.
 */
export type Viewer = { id?: string; userType?: string };

/** Of these candidates, the ids whose full profile the viewer may see. */
const candidatesOpenTo = async (viewer: Viewer | undefined, candidateIds: unknown[]): Promise<Set<string>> => {
  const ids = [...new Set(candidateIds.map(String))].filter((id) => Types.ObjectId.isValid(id));
  if (!viewer?.id || ids.length === 0) return new Set();
  if (viewer.userType === UserType.ADMIN) return new Set(ids);

  const viewerId = String(viewer.id);
  const me = new Types.ObjectId(viewerId);
  const candidates = ids.map((id) => new Types.ObjectId(id));
  const open = new Set(ids.filter((id) => id === viewerId));

  const [connections, ownJobIds] = await Promise.all([
    FriendList.find({
      status: "accepted",
      $or: [
        { senderId: me, receiverId: { $in: candidates } },
        { receiverId: me, senderId: { $in: candidates } },
      ],
    })
      .select("senderId receiverId")
      .lean(),
    viewer.userType === UserType.EMPLOYER ? Job.find({ "creator.creatorId": me }).distinct("_id") : Promise.resolve([]),
  ]);
  for (const { senderId, receiverId } of connections) {
    open.add(String(senderId) === viewerId ? String(receiverId) : String(senderId));
  }

  if (ownJobIds.length > 0) {
    const applicants = await JobApply.find({
      jobId: { $in: ownJobIds },
      candidateId: { $in: candidates },
      isDeleted: false,
    }).distinct("candidateId");
    for (const id of applicants) open.add(String(id));
  }
  return open;
};

const canSeeFullProfile = async (viewer: Viewer | undefined, candidateId: unknown): Promise<boolean> =>
  (await candidatesOpenTo(viewer, [candidateId])).has(String(candidateId));

/** Stops the request when the viewer may not see this candidate's full profile. */
const assertCanSeeFullProfile = async (viewer: Viewer | undefined, candidateId: unknown): Promise<void> => {
  if (!(await canSeeFullProfile(viewer, candidateId))) {
    throw new AppError(StatusCodes.FORBIDDEN, "You can see this after the candidate accepts your access request");
  }
};

/** What every candidate card shows beside the profile: the verification badge and Available / Paused. */
const cardFactsOf = async (candidateIds: unknown[]) => {
  const ids = candidateIds.map(String).filter((id) => Types.ObjectId.isValid(id)).map((id) => new Types.ObjectId(id));
  if (ids.length === 0) return { verified: new Set<string>(), paused: new Set<string>() };
  const [verified, paused] = await Promise.all([
    AdminVerification.find({ userId: { $in: ids }, status: "approved" }).distinct("userId"),
    User.find({ _id: { $in: ids }, availabilityStatus: "paused" }).distinct("_id"),
  ]);
  return { verified: new Set(verified.map(String)), paused: new Set(paused.map(String)) };
};

/** Candidates as this viewer may see them. `hasFullAccess` tells the page which of the two it got. */
const viewCandidatesAs = async <T extends { _id: unknown }>(
  viewer: Viewer | undefined,
  candidates: T[]
): Promise<(T & { hasFullAccess: boolean; isAdminVerified: boolean; availabilityStatus: "available" | "paused" })[]> => {
  const ids = candidates.map((candidate) => candidate._id);
  const [open, facts] = await Promise.all([candidatesOpenTo(viewer, ids), cardFactsOf(ids)]);
  return candidates.map((candidate) => {
    const hasFullAccess = open.has(String(candidate._id));
    return {
      ...(hasFullAccess ? candidate : toMiniProfile(candidate, { previews: !!viewer?.id })),
      hasFullAccess,
      isAdminVerified: facts.verified.has(String(candidate._id)),
      availabilityStatus: facts.paused.has(String(candidate._id)) ? ("paused" as const) : ("available" as const),
    };
  });
};

export const ProfileAccessService = {
  candidatesOpenTo,
  canSeeFullProfile,
  assertCanSeeFullProfile,
  viewCandidatesAs,
  cardFactsOf,
};
