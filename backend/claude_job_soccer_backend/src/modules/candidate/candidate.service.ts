import type { Lang } from "../../shared/i18n";
import { StatusCodes } from "http-status-codes";
import { qualityFor, toPublicQuality } from "../profileQuality/profileQuality.view";
import AppError from "../../errors/AppError";
import { User } from "../user/user.model";
import { CandidateRole } from "../user/user.interface";
import {
  SearchHistoryService,
  SearchEntityType,
} from "../searchHistory/searchHistory.service";
import { Types } from "mongoose";

// Import models for filtering
import { CandidateShortList } from "../candidateShortList/candidateShortList.model";
import { FriendList } from "../friendlist/friendlist.model";
import { getCandidateModel } from "../../shared/util/getCandidateModel";
import { Follow } from "../follow/follow.model";
import { AdminVerification } from "../adminVerification/adminVerification.model";
import { CandidateResume } from "../candidateResume/candidateResume.model";
import { personNameCondition, searchWords } from "../../shared/util/searchWords";
import { ProfileAccessService, Viewer } from "../profileAccess/profileAccess.service";

const MAX_SEARCH_PAGE_SIZE = 50;

/**
 * Search candidates by name, category, and country, best Profile Quality first
 * Supports pagination and filtering
 * When authenticated, includes relationship fields:
 * 1. isShortlisted - Whether the candidate is shortlisted by the current user
 * 2. friendRequestStatus - Friend request status and type (sent/received) from user's perspective
 *
 * @param query - Query parameters for filtering
 * @param viewer - The signed-in user, if any. Decides who comes with the full or the mini profile
 */
const searchCandidates = async (
  query: Record<string, unknown>,
  viewer?: Viewer,
  lang: Lang = "en"
) => {
  const userId = viewer?.id;
  const { searchTerm, role, country, page = 1 } = query;
  // One call cannot list every candidate: the page size is capped.
  const limit = Math.min(Math.max(Number(query.limit) || 10, 1), MAX_SEARCH_PAGE_SIZE);

  const words = searchWords(searchTerm);

  // Build base user query for candidates only
  let userQuery: any = {
    userType: "candidate",
    isDeleted: { $ne: true },
    profileId: { $exists: true, $ne: null }, // Only users with profiles
    _id: { $ne: userId ? new Types.ObjectId(userId) : undefined }, // Exclude self if authenticated
  };

  // Filter by candidate role/category if provided
  if (role) {
    userQuery.role = role;
  }

  // Search by name: every word must be in the first or last name
  if (words.length) {
    Object.assign(userQuery, personNameCondition(words));
  }

  // The country is saved on the profile: narrow the users before paging, so no match is lost
  if (country) {
    const roles = role ? [role as CandidateRole] : Object.values(CandidateRole);
    const ids = await Promise.all(
      roles.map((r) => (getCandidateModel(r) as any).distinct("_id", { country: String(country) }))
    );
    userQuery.profileId = { $in: ids.flat().map(String) };
  }

  // Higher Profile Quality ranks higher (client decision). Featured candidates are a separate,
  // pinned list. _id keeps the order stable between pages for equal scores.
  const users = await User.find(userQuery)
    .sort({ "profileQuality.score": -1, _id: 1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit))
    .lean();

  // Batch fetch relationship data for performance (only if user is authenticated)
  let shortlistMap = new Map<string, boolean>();
  let friendRequestMap = new Map<
    string,
    { status: string; type: "sent" | "received" }
  >();

  if (userId && users.length > 0) {
    const userIds = users.map((u) => u._id);

    // Batch fetch shortlist data
    const shortlisted = await CandidateShortList.find({
      shortlistedById: new Types.ObjectId(userId),
      candidateId: { $in: userIds },
    })
      .select("candidateId")
      .lean();

    shortlisted.forEach((item) => {
      shortlistMap.set(item.candidateId.toString(), true);
    });

    // Batch fetch friend request data
    const friendRequests = await FriendList.find({
      $or: [
        { senderId: new Types.ObjectId(userId), receiverId: { $in: userIds } },
        { receiverId: new Types.ObjectId(userId), senderId: { $in: userIds } },
      ],
    })
      .select("senderId receiverId status")
      .lean();

    friendRequests.forEach((fr) => {
      const isSender = fr.senderId.toString() === userId;
      const otherUserId = isSender
        ? fr.receiverId.toString()
        : fr.senderId.toString();

      friendRequestMap.set(otherUserId, {
        status: fr.status,
        type: isSender ? "sent" : "received",
      });
    });
  }

  // Fetch profile details for each user with relationship fields
  const candidatesWithProfiles = await Promise.all(
    users.map(async (user) => {
      const candidateModel = getCandidateModel(user.role as CandidateRole);
      const profile = await candidateModel.findById(user.profileId).lean();

      const userId_str = user._id.toString();

      return {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        userType: user.userType,
        profile,
        profileQuality: toPublicQuality(user.profileQuality, lang),
        interviewScore: user.interviewScore ?? null,
        // Relationship fields (only present when user is authenticated)
        ...(userId && {
          isShortlisted: shortlistMap.get(userId_str) || false,
          friendRequestStatus: friendRequestMap.get(userId_str) || null,
        }),
      };
    })
  );

  // Count total for pagination
  const total = await User.countDocuments(userQuery);
  const totalPage = Math.ceil(total / Number(limit));

  // Only searches that found someone feed "popular searches"
  if (words.length && total > 0 && Number(page) === 1) {
    await SearchHistoryService.recordSearch(SearchEntityType.CANDIDATE, words.join(" "), userId);
  }

  return {
    result: await ProfileAccessService.viewCandidatesAs(viewer, candidatesWithProfiles),
    meta: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPage,
    },
  };
};

/**
 * Candidates shown first on the home page (manual list, no DB field).
 * Edit this list to change who is featured; the rest follow in a fixed order.
 */
const PINNED_FEATURED_CANDIDATE_IDS = [
  "9d7b48a1d2396fea4042422d", // Jesse Montana - On field staff
  "9f27b9693b6ab15a2a8363d7", // María González - Office Staff
  "8cfb63a228e5356eb4235651", // Tyler Brooks - College/University Player
].map((id) => new Types.ObjectId(id));

const FEATURED_PER_CATEGORY = 3;

/**
 * Get featured candidates grouped by category
 * Returns max 3 candidates per category, pinned candidates first, then oldest first
 * When authenticated, includes relationship fields for each candidate
 */
const getFeaturedCandidates = async (viewer?: Viewer, lang: Lang = "en") => {
  const userId = viewer?.id;
  const categories = [
    CandidateRole.PROFESSIONAL_PLAYER,
    CandidateRole.SEMI_PROFESSIONAL_PLAYER,
    CandidateRole.AMATEUR_PLAYER,
    CandidateRole.HIGH_SCHOOL,
    CandidateRole.COLLEGE_UNIVERSITY,
    CandidateRole.ON_FIELD_STAFF,
    CandidateRole.OFFICE_STAFF,
  ];

  const featuredCandidates: Record<string, any[]> = {};

  await Promise.all(
    categories.map(async (category) => {
      const baseFilter = {
        userType: "candidate",
        role: category,
        isDeleted: { $ne: true },
        profileId: { $exists: true, $ne: null },
      };
      const notSelf = userId ? { $ne: new Types.ObjectId(userId) } : undefined; // Exclude self if authenticated

      // Pinned candidates first (in list order), then the rest in a fixed order
      const pinnedUsers = (
        await User.find({
          ...baseFilter,
          _id: { $in: PINNED_FEATURED_CANDIDATE_IDS, ...notSelf },
        }).lean()
      ).sort(
        (a, b) =>
          PINNED_FEATURED_CANDIDATE_IDS.findIndex((id) => id.equals(a._id)) -
          PINNED_FEATURED_CANDIDATE_IDS.findIndex((id) => id.equals(b._id))
      );
      const otherUsers = await User.find({
        ...baseFilter,
        _id: { $nin: PINNED_FEATURED_CANDIDATE_IDS, ...notSelf },
      })
        .sort({ _id: 1 })
        .limit(FEATURED_PER_CATEGORY - pinnedUsers.length)
        .lean();
      const users = [...pinnedUsers, ...otherUsers].slice(0, FEATURED_PER_CATEGORY);

      // Batch fetch relationship data for performance (only if user is authenticated)
      let shortlistMap = new Map<string, boolean>();
      let friendRequestMap = new Map<
        string,
        { status: string; type: "sent" | "received" }
      >();

      if (userId && users.length > 0) {
        const userIds = users.map((u) => u._id);

        // Batch fetch shortlist data
        const shortlisted = await CandidateShortList.find({
          shortlistedById: new Types.ObjectId(userId),
          candidateId: { $in: userIds },
        })
          .select("candidateId")
          .lean();

        shortlisted.forEach((item) => {
          shortlistMap.set(item.candidateId.toString(), true);
        });

        // Batch fetch friend request data
        const friendRequests = await FriendList.find({
          $or: [
            {
              senderId: new Types.ObjectId(userId),
              receiverId: { $in: userIds },
            },
            {
              receiverId: new Types.ObjectId(userId),
              senderId: { $in: userIds },
            },
          ],
        })
          .select("senderId receiverId status")
          .lean();

        friendRequests.forEach((fr) => {
          const isSender = fr.senderId.toString() === userId;
          const otherUserId = isSender
            ? fr.receiverId.toString()
            : fr.senderId.toString();

          friendRequestMap.set(otherUserId, {
            status: fr.status,
            type: isSender ? "sent" : "received",
          });
        });
      }

      // Fetch profile details for each user with relationship fields
      const candidatesWithProfiles = await Promise.all(
        users.map(async (user) => {
          const candidateModel = getCandidateModel(user.role as CandidateRole);
          const profile = await candidateModel.findById(user.profileId).lean();

          const userId_str = user._id.toString();

          return {
            _id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            role: user.role,
            profileImage: user.profileImage,
            userType: user.userType,
            profile,
            profileQuality: toPublicQuality(user.profileQuality, lang),
        interviewScore: user.interviewScore ?? null,
            // Relationship fields (only present when user is authenticated)
            ...(userId && {
              isShortlisted: shortlistMap.get(userId_str) || false,
              friendRequestStatus: friendRequestMap.get(userId_str) || null,
            }),
          };
        })
      );

      // Use a more readable key name
      const categoryKey = category.replace(/\s+/g, "");
      featuredCandidates[categoryKey] = await ProfileAccessService.viewCandidatesAs(viewer, candidatesWithProfiles);
    })
  );

  return featuredCandidates;
};

/**
 * Get candidate by ID: the full profile for viewers with access, the mini profile for everyone else
 * When authenticated, includes relationship fields
 */
const getCandidateById = async (id: string, viewer?: Viewer, lang: Lang = "en") => {
  const userId = viewer?.id;
  const user = await User.findById(id).lean();

  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, "Candidate not found");
  }

  if (user.userType !== "candidate") {
    throw new AppError(StatusCodes.BAD_REQUEST, "User is not a candidate");
  }

  if (!user.profileId) {
    throw new AppError(StatusCodes.NOT_FOUND, "Candidate profile not found");
  }

   // Check if authenticated user is following this employer and get follower count
  const [isFollowing, followerCount] = await Promise.all([
    userId
      ? Follow.exists({
          followerId: new Types.ObjectId(userId),
          followingId: new Types.ObjectId(id),
        }).then((result) => !!result)
      : Promise.resolve(false),
    Follow.countDocuments({
      followingId: new Types.ObjectId(id),
    }),
  ]);

  // Get profile details
  const candidateModel = getCandidateModel(user.role as CandidateRole);
  const profile = await candidateModel.findById(user.profileId).lean();

  if (!profile) {
    throw new AppError(StatusCodes.NOT_FOUND, "Profile details not found");
  }

  // Fetch admin verification status and active resume
  const [adminVerification, resume] = await Promise.all([
    AdminVerification.findOne({ userId: user._id }).lean(),
    CandidateResume.findOne({ userId: user._id.toString(), isActive: true }).lean(),
  ]);

  // Fetch relationship data if user is authenticated
  let isShortlisted = false;
  let friendRequestStatus: {
    status: string;
    type: "sent" | "received";
  } | null = null;

  if (userId) {
    // Check if shortlisted
    const shortlist = await CandidateShortList.findOne({
      shortlistedById: new Types.ObjectId(userId),
      candidateId: user._id,
    }).lean();

    isShortlisted = !!shortlist;

    // Check friend request status
    const friendRequest = await FriendList.findOne({
      $or: [
        { senderId: new Types.ObjectId(userId), receiverId: user._id },
        { receiverId: new Types.ObjectId(userId), senderId: user._id },
      ],
    })
      .select("senderId receiverId status")
      .lean();

    if (friendRequest) {
      const isSender = friendRequest.senderId.toString() === userId;
      friendRequestStatus = {
        status: friendRequest.status,
        type: isSender ? "sent" : "received",
      };
    }
  }

  const [seen] = await ProfileAccessService.viewCandidatesAs(viewer, [{
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    profileQuality: qualityFor(user.profileQuality, user._id, userId, lang),
    interviewScore: user.interviewScore ?? null,
    profileImage: user.profileImage,
    userType: user.userType,
    isVerified: user.isVerified,
    profile,
    // Relationship fields (only present when user is authenticated)
    ...(userId && {
      isShortlisted,
      friendRequestStatus,
    }),
    isFollowing,
    followerCount,
    isAdminVerified: adminVerification?.status === "approved",
    resume: resume ? { fileName: resume.resumeFileName, url: resume.resumeUrl } : null,
  }]);
  return seen;
};

export const CandidateServices = {
  searchCandidates,
  getFeaturedCandidates,
  getCandidateById,
};
