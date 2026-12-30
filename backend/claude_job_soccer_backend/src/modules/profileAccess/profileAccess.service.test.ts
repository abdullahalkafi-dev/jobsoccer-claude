import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminVerification } from "../adminVerification/adminVerification.model";
import { FriendList } from "../friendlist/friendlist.model";
import { Job } from "../job/job.model";
import { JobApply } from "../jobApply/jobApply.model";
import { User } from "../user/user.model";
import { ProfileAccessService } from "./profileAccess.service";

const id = (n: number) => String(n).padStart(24, "0");
const [employer, accepted, applied, stranger] = [id(1), id(2), id(3), id(4)];
const { candidatesOpenTo, canSeeFullProfile, assertCanSeeFullProfile, viewCandidatesAs } = ProfileAccessService;

let connections: { senderId: string; receiverId: string }[];
let applicants: string[];
beforeEach(() => {
  connections = [{ senderId: employer, receiverId: accepted }];
  applicants = [applied];
  vi.spyOn(FriendList, "find").mockImplementation((() => ({ select: () => ({ lean: async () => connections }) })) as any);
  vi.spyOn(AdminVerification, "find").mockReturnValue({ distinct: async () => [accepted] } as any);
  vi.spyOn(User, "find").mockReturnValue({ distinct: async () => [stranger] } as any);
  vi.spyOn(Job, "find").mockReturnValue({ distinct: async () => [id(90)] } as any);
  vi.spyOn(JobApply, "find").mockImplementation((() => ({ distinct: async () => applicants })) as any);
});
afterEach(() => vi.restoreAllMocks());

const candidate = (_id: string) => ({
  _id,
  firstName: "Ana",
  email: "ana@example.com",
  profile: { position: "Striker", country: "Brazil", currentClub: "FC Secret", phoneNumber: "+55", dateOfBirth: "2001-02-03", videos: [{ url: "/videos/a.mp4" }] },
  resume: { url: "/docs/cv.pdf" },
});

describe("who sees a candidate's full profile", () => {
  it("an employer: only accepted candidates and applicants", async () => {
    const open = await candidatesOpenTo({ id: employer, userType: "employer" }, [accepted, applied, stranger]);
    expect([...open].sort()).toEqual([accepted, applied]);
  });

  it("only accepted requests and applications that are not withdrawn are asked for", async () => {
    await candidatesOpenTo({ id: employer, userType: "employer" }, [stranger]);
    expect(vi.mocked(FriendList.find).mock.calls[0][0]).toMatchObject({ status: "accepted" });
    expect(vi.mocked(JobApply.find).mock.calls[0][0]).toMatchObject({ isDeleted: false });
  });

  it("the connection works in both directions", async () => {
    connections = [{ senderId: accepted, receiverId: stranger }];
    expect(await canSeeFullProfile({ id: stranger, userType: "candidate" }, accepted)).toBe(true);
  });

  it("a candidate sees their own profile, not a stranger's, and has no applicants", async () => {
    connections = [];
    expect(await canSeeFullProfile({ id: stranger, userType: "candidate" }, stranger)).toBe(true);
    expect(await canSeeFullProfile({ id: stranger, userType: "candidate" }, applied)).toBe(false);
    expect(Job.find).not.toHaveBeenCalled();
  });

  it("an admin sees everyone, a visitor nobody", async () => {
    expect(await canSeeFullProfile({ id: id(9), userType: "admin" }, stranger)).toBe(true);
    expect(await canSeeFullProfile(undefined, accepted)).toBe(false);
    expect(await canSeeFullProfile({}, accepted)).toBe(false);
  });

  it("ids that are not real ids never open anything", async () => {
    expect((await candidatesOpenTo({ id: id(9), userType: "admin" }, ["", "x", undefined])).size).toBe(0);
  });

  it("refuses with 403", async () => {
    await expect(assertCanSeeFullProfile({ id: employer, userType: "employer" }, stranger)).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("viewCandidatesAs", () => {
  it("adds the badge and Available / Paused to every card", async () => {
    const [verified, paused] = await viewCandidatesAs(undefined, [candidate(accepted), candidate(stranger)]);
    expect(verified).toMatchObject({ isAdminVerified: true, availabilityStatus: "available" });
    expect(paused).toMatchObject({ isAdminVerified: false, availabilityStatus: "paused" });
  });

  it("sends the full profile or the mini profile, and says which", async () => {
    const [open, closed] = await viewCandidatesAs({ id: employer, userType: "employer" }, [candidate(accepted), candidate(stranger)]);
    expect(open).toEqual({ ...candidate(accepted), hasFullAccess: true, isAdminVerified: true, availabilityStatus: "available" });
    expect(closed).toMatchObject({ firstName: "Ana", hasFullAccess: false, resume: null, profile: { position: "Striker", country: "Brazil", videos: [] } });
    expect(JSON.stringify(closed)).not.toMatch(/ana@example|FC Secret|\+55|2001-02-03|a\.mp4|cv\.pdf/);
  });
});
