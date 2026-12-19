import { isPlayerJobCategory, jobFieldFilter } from "./job.fields";
import { jobWordCondition, rankJobMatches, searchWords } from "../../shared/util/searchWords";
import { addOrganisationNames, findOrganisationUserIds } from "../employer/organisationSearch";
import { accentInsensitiveRegex } from "../../shared/util/searchRegex";
import { Job } from "./job.model";
import { IJob, JobStatus } from "./job.interface";
import { QueryBuilder } from "../../shared/builder/QueryBuilder";
import AppError from "../../errors/AppError";
import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { SearchHistoryService, SearchEntityType } from "../searchHistory/searchHistory.service";
import { getDateFilterRange, DateFilter } from "./job.constants";
import { User } from "../user/user.model";
import { PREMIUM_MIN_SCORE } from "../profileQuality/profileQuality.interface";
import { SavedJob } from "../savedJobs/savesJobs.model";
import { JobApply } from "../jobApply/jobApply.model";
import { CandidateRole } from "../user/user.interface";


/**
 * Create a new job posting
 */
const createJob = async (jobData: Partial<IJob>): Promise<IJob> => {
  // The premium flag belongs to the admins; an employer cannot set it.
  const { isPremium: _ignored, ...employerData } = jobData;
  // A player job has no contract type (it shows its category); a staff job needs one
  if (isPlayerJobCategory(employerData.jobCategory)) delete employerData.contractType;
  else if (!employerData.contractType) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Contract type is required for staff jobs");
  }
  const job = await Job.create(employerData);
  return job.toObject();
};

/**
 * Get all jobs with advanced filtering, searching, and pagination
 * OPTIMIZED: Uses text index for search, compound indexes for filters
 * SEMI-PRIVATE: When authenticated, excludes jobs user has saved or applied to
 * 
 * @param query - Query parameters for filtering
 * @param userId - Optional user ID for authenticated filtering
 */
const getAllJobs = async (query: Record<string, any>, userId?: string) => {
  // Track search term for history if provided
  if (query.searchTerm && typeof query.searchTerm === 'string') {
    // Don't await - fire and forget to avoid slowing down the query
    SearchHistoryService.recordSearch(SearchEntityType.JOB, query.searchTerm).catch(err => 
      console.error('Failed to record search history:', err)
    );
  }

  // Build base query object
  const queryFilter: any = {};

  // Every word must be found in the job itself or in the name of the club that posted it
  const words = searchWords(query.searchTerm);
  const clubIdsByWord = await Promise.all(words.map((word) => findOrganisationUserIds([word])));
  if (words.length) {
    queryFilter.$and = words.map((word, i) => jobWordCondition(word, clubIdsByWord[i]));
  }

  // Status filter (default to active) - IMPORTANT: Put this first for index usage
  queryFilter.status = query.status || "active";

  // Apply filterable fields in order of index importance
  if (query.jobCategory) queryFilter.jobCategory = query.jobCategory;
  if (query.location) queryFilter.location = accentInsensitiveRegex(String(query.location));
  if (query.country) queryFilter.country = query.country;
  if (query.contractType) queryFilter.contractType = query.contractType;
  if (query.position) queryFilter.position = query.position;
  if (query.experience) queryFilter.experience = query.experience;
  // A "field" card on the Candidates page (players, coaches, ...) is a group of categories or positions
  Object.assign(queryFilter, jobFieldFilter(query.field));
  if (query.creatorId) queryFilter["creator.creatorId"] = query.creatorId;
  if (query["creator.creatorRole"]) queryFilter["creator.creatorRole"] = query["creator.creatorRole"];

  // Date filter - filter by when job was created
  if (query.dateFilter && query.dateFilter !== "Any Time") {
    const startDate = getDateFilterRange(query.dateFilter as DateFilter);
    if (startDate) {
      queryFilter.createdAt = { $gte: startDate };
    }
  }

  // Salary range filters
  if (query.minSalary) {
    queryFilter["salary.min"] = { $gte: Number(query.minSalary) };
  }
  if (query.maxSalary) {
    queryFilter["salary.max"] = { $lte: Number(query.maxSalary) };
  }

  // Premium jobs (marked by an admin): ?premium=true shows only premium, ?premium=false hides them
  if (query.premium === "true") queryFilter.isPremium = true;
  else if (query.premium === "false") queryFilter.isPremium = { $ne: true };

  // Pagination
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 9999;
  const skip = (page - 1) * limit;

  // Sorting
  let sortBy: any = { createdAt: -1 }; // Default sort
  if (query.sortBy) {
    const sortField = query.sortBy.startsWith('-') 
      ? query.sortBy.substring(1) 
      : query.sortBy;
    const sortOrder = query.sortBy.startsWith('-') ? -1 : 1;
    sortBy = { [sortField]: sortOrder };
  }

  // A search without an explicit sort shows the best matches first: order the ids, then load
  // only the wanted page
  const findPage = async () => {
    const withCreator = (filter: any) =>
      Job.find(filter).populate("creator.creatorId", "firstName lastName email profileImage role");

    if (!words.length || query.sortBy) {
      return withCreator(queryFilter).sort(sortBy).skip(skip).limit(limit).lean().exec();
    }

    const matches = await Job.find(queryFilter)
      .select("jobTitle position creator.creatorId")
      .sort({ createdAt: -1, _id: 1 })
      .lean()
      .exec();
    const ids = rankJobMatches(matches, words, clubIdsByWord)
      .slice(skip, skip + limit)
      .map((job) => job._id);
    const loaded = await withCreator({ _id: { $in: ids } }).lean().exec();
    const byId = new Map(loaded.map((job) => [String(job._id), job]));
    return ids.map((id) => byId.get(String(id))!).filter(Boolean);
  };
  const findPageWithNames = async () => addOrganisationNames(await findPage());

  // Execute queries in parallel for better performance
  const [jobs, total, savedJobIds, appliedJobIds] = await Promise.all([
    findPageWithNames(),
    Job.countDocuments(queryFilter).exec(),
    // Get saved job IDs if user is authenticated
    userId
      ? SavedJob.find({ userId: new Types.ObjectId(userId) })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
    // Get applied job IDs if user is authenticated
    userId
      ? JobApply.find({ candidateId: new Types.ObjectId(userId), isDeleted: false })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);

  // Create Sets for O(1) lookup performance
  const savedJobIdSet = new Set(savedJobIds.map(s => s.jobId.toString()));
  const appliedJobIdSet = new Set(appliedJobIds.map(a => a.jobId.toString()));

  // Only searches that found a job feed "popular searches" (not awaited: it must not slow the list)
  if (words.length && total > 0 && page === 1) {
    SearchHistoryService.recordSearch(SearchEntityType.JOB, words.join(" ")).catch(err =>
      console.error('Failed to record search history:', err)
    );
  }

  // Add isApplied and isSaved fields to each job
  const jobsWithStatus = jobs.map(job => ({
    ...job,
    isApplied: appliedJobIdSet.has(job._id.toString()),
    isSaved: savedJobIdSet.has(job._id.toString()),
  }));

  return {
    data: jobsWithStatus,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

/**
 * Get active jobs only (most common query)
 * OPTIMIZED: Uses status index as first filter
 */
const getActiveJobs = async (filters: {
  jobCategory?: string;
  location?: string;
  country?: string;
  contractType?: string;
  experience?: string;
  minSalary?: number;
  maxSalary?: number;
  premium?: boolean;
  dateFilter?: DateFilter;
  employerRole?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
}) => {
  const {
    jobCategory,
    location,
    country,
    contractType,
    experience,
    minSalary,
    maxSalary,
    premium,
    dateFilter,
    employerRole,
    page = 1,
    limit = 20,
    sortBy = "-createdAt",
  } = filters;

  const queryFilter: any = { status: "active" };

  // Build query filters (order matters for index usage)
  if (jobCategory) queryFilter.jobCategory = jobCategory;
  if (location) queryFilter.location = accentInsensitiveRegex(String(location));
  if (country) queryFilter.country = country;
  if (contractType) queryFilter.contractType = contractType;
  if (experience) queryFilter.experience = experience;
  if (employerRole) queryFilter["creator.creatorRole"] = employerRole;

  // Date filter - filter by when job was created
  if (dateFilter && dateFilter !== "Any Time") {
    const startDate = getDateFilterRange(dateFilter);
    if (startDate) {
      queryFilter.createdAt = { $gte: startDate };
    }
  }

  // Salary range filtering
  if (minSalary !== undefined) {
    queryFilter["salary.min"] = { $gte: minSalary };
  }
  if (maxSalary !== undefined) {
    queryFilter["salary.max"] = { $lte: maxSalary };
  }

  if (premium === true) queryFilter.isPremium = true;
  else if (premium === false) queryFilter.isPremium = { $ne: true };

  const skip = (page - 1) * limit;

  // Parallel execution for better performance
  const [jobs, total] = await Promise.all([
    Job.find(queryFilter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate("creator.creatorId", "firstName lastName email profileImage")
      .lean(),
    Job.countDocuments(queryFilter),
  ]);

  await addOrganisationNames(jobs);

  return {
    data: jobs,
    meta: {
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      total,
      limit,
    },
  };
};

/**
 * Get single job by ID
 * OPTIMIZED: Uses _id index (default)
 * SEMI-PRIVATE: When authenticated, includes isApplied/isSaved fields
 * 
 * @param id - Job ID
 * @param userId - Optional user ID for authenticated users
 */
const getJobById = async (id: string, userId?: string) => {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid job ID");
  }

  const [job, savedJobIds, appliedJobIds] = await Promise.all([
    Job.findById(id)
      .populate("creator.creatorId", "firstName lastName email profileImage role")
      .lean(),
    // Get saved job IDs if user is authenticated
    userId
      ? SavedJob.find({ userId: new Types.ObjectId(userId), jobId: new Types.ObjectId(id) })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
    // Get applied job IDs if user is authenticated
    userId
      ? JobApply.find({ candidateId: new Types.ObjectId(userId), jobId: new Types.ObjectId(id), isDeleted: false })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);

  if (!job) {
    throw new AppError(StatusCodes.NOT_FOUND, "Job not found");
  }
  await addOrganisationNames([job]);

  // Add isApplied and isSaved fields, and (premium jobs) whether this candidate may apply
  const jobWithStatus = {
    ...job,
    isApplied: appliedJobIds.length > 0,
    isSaved: savedJobIds.length > 0,
    premiumAccess: job.isPremium ? await premiumAccessFor(userId) : null,
  };

  return jobWithStatus;
};

/**
 * Premium jobs are visible to everyone, but only candidates with a Profile Quality
 * Score of at least {@link PREMIUM_MIN_SCORE} may apply. Returns what the screen needs
 * to explain it (null for visitors and employers, who do not apply).
 */
const premiumAccessFor = async (userId?: string) => {
  if (!userId) return null;
  const user = await User.findById(userId).select("userType profileQuality").lean();
  if (!user || user.userType !== "candidate") return null;
  const score = (user.profileQuality as { score?: number } | undefined)?.score ?? 0;
  return { required: PREMIUM_MIN_SCORE, score, canApply: score >= PREMIUM_MIN_SCORE };
};

/**
 * Get all jobs posted by a specific employer
 * OPTIMIZED: Uses compound index { "creator.creatorId": 1, status: 1, createdAt: -1 }
 */
const getJobsByEmployer = async (employerId: string, status?: JobStatus) => {
  if (!Types.ObjectId.isValid(employerId)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid employer ID");
  }

  const queryFilter: any = { "creator.creatorId": employerId };
  if (status) queryFilter.status = status;

  const jobs = await Job.find(queryFilter)
    .sort("-createdAt")
    .select("-searchKeywords") // Exclude internal fields
    .lean();

  return {
    data: jobs,
    meta: {
      total: jobs.length,
      employerId,
    },
  };
};

/**
 * Get trending/popular jobs
 * OPTIMIZED: Uses compound index { status: 1, applicationCount: -1, createdAt: -1 }
 */
const getTrendingJobs = async (limit: number = 10) => {
  const jobs = await Job.find({ status: "active" })
    .sort({ applicationCount: -1, createdAt: -1 })
    .limit(limit)
    .populate("creator.creatorId", "firstName lastName email profileImage")
    .select("-searchKeywords")
    .lean();

  await addOrganisationNames(jobs);

  return {
    data: jobs,
    meta: {
      total: jobs.length,
      type: "trending",
    },
  };
};

/**
 * Get jobs expiring soon
 * OPTIMIZED: Uses compound index { status: 1, deadline: 1 }
 */
const getExpiringJobs = async (daysAhead: number = 7) => {
  const today = new Date();
  const futureDate = new Date();
  futureDate.setDate(today.getDate() + daysAhead);

  const jobs = await Job.find({
    status: "active",
    deadline: {
      $gte: today,
      $lte: futureDate,
    },
  })
    .sort({ deadline: 1 })
    .populate("creator.creatorId", "firstName lastName email profileImage")
    .select("-searchKeywords")
    .lean();

  await addOrganisationNames(jobs);

  return {
    data: jobs,
    meta: {
      total: jobs.length,
      expiringWithinDays: daysAhead,
    },
  };
};

/**
 * Update job
 * Validates ownership if employerId is provided
 */
const updateJob = async (
  jobId: string,
  updateData: Partial<IJob>,
  employerId?: string
) => {
  if (!Types.ObjectId.isValid(jobId)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid job ID");
  }

  const job = await Job.findById(jobId);

  if (!job) {
    throw new AppError(StatusCodes.NOT_FOUND, "Job not found");
  }

  // Verify ownership if employerId is provided
  if (employerId && job.creator.creatorId.toString() !== employerId) {
    throw new AppError(
      StatusCodes.FORBIDDEN,
      "You are not authorized to update this job"
    );
  }

  // Update job (the premium flag is never changed by an employer)
  const { isPremium: _ignored, ...employerUpdate } = updateData;
  Object.assign(job, employerUpdate);
  if (isPlayerJobCategory(job.jobCategory)) job.contractType = undefined as any;
  await job.save(); // This triggers pre-save middleware

  return job.toObject();
};

/**
 * Delete job (soft delete by changing status)
 * OPTIMIZED: Uses updateOne instead of findAndUpdate
 */
const deleteJob = async (jobId: string, employerId?: string) => {
  if (!Types.ObjectId.isValid(jobId)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid job ID");
  }

  const job = await Job.findById(jobId).select("creator").lean();

  if (!job) {
    throw new AppError(StatusCodes.NOT_FOUND, "Job not found");
  }

  // Verify ownership
  if (employerId && job.creator.creatorId.toString() !== employerId) {
    throw new AppError(
      StatusCodes.FORBIDDEN,
      "You are not authorized to delete this job"
    );
  }

  // Soft delete - change status to closed
  await Job.updateOne({ _id: jobId }, { status: "closed" });

  return { message: "Job deleted successfully" };
};

/**
 * Increment application count
 * OPTIMIZED: Atomic update without fetching document
 */
const incrementApplicationCount = async (jobId: string) => {
  if (!Types.ObjectId.isValid(jobId)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid job ID");
  }

  const result = await Job.updateOne(
    { _id: jobId },
    { $inc: { applicationCount: 1 } }
  );

  if (result.matchedCount === 0) {
    throw new AppError(StatusCodes.NOT_FOUND, "Job not found");
  }

  return { message: "Application count updated" };
};

/**
 * Get jobs by multiple categories (for candidate recommendations)
 * OPTIMIZED: Uses $in operator with jobCategory index
 */
const getJobsByCategories = async (categories: string[], limit: number = 20) => {
  const jobs = await Job.find({
    status: "active",
    jobCategory: { $in: categories },
  })
    .sort("-createdAt")
    .limit(limit)
    .populate("creator.creatorId", "firstName lastName email profileImage")
    .select("-searchKeywords")
    .lean();

  await addOrganisationNames(jobs);

  return {
    data: jobs,
    meta: {
      total: jobs.length,
      categories,
    },
  };
};

/**
 * Get job statistics for employer dashboard
 * OPTIMIZED: Uses aggregation pipeline with indexes
 */
const getEmployerJobStats = async (employerId: string) => {
  if (!Types.ObjectId.isValid(employerId)) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Invalid employer ID");
  }

  const stats = await Job.aggregate([
    {
      $match: { "creator.creatorId": new Types.ObjectId(employerId) },
    },
    {
      $group: {
        _id: "$status",
        count: { $sum: 1 },
        totalApplications: { $sum: "$applicationCount" },
      },
    },
  ]);

  return {
    data: stats,
    meta: {
      employerId,
    },
  };
};

/**
 * Bulk update job status (for admin or automated tasks)
 * OPTIMIZED: Uses updateMany for batch operations
 */
const bulkUpdateStatus = async (jobIds: string[], newStatus: JobStatus) => {
  const objectIds = jobIds.map((id) => {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(StatusCodes.BAD_REQUEST, `Invalid job ID: ${id}`);
    }
    return new Types.ObjectId(id);
  });

  const result = await Job.updateMany(
    { _id: { $in: objectIds } },
    { status: newStatus }
  );

  return {
    message: "Jobs updated successfully",
    modifiedCount: result.modifiedCount,
  };
};

/**
 * Auto-expire jobs past deadline
 * OPTIMIZED: Batch update using updateMany
 * Should be run as a cron job
 */
const expireOldJobs = async () => {
  const result = await Job.updateMany(
    {
      status: "active",
      deadline: { $lt: new Date() },
    },
    {
      status: "expired",
    }
  );

  return {
    message: "Expired jobs updated",
    count: result.modifiedCount,
  };
};

/**
 * Get job counts grouped by role/jobCategory for home page display
 * Returns all candidate roles with their counts (0 if no jobs exist)
 * Returns: [{ role: "Professional Player", jobCount: 4 }, ...]
 */
const getJobCountsByRole = async () => {
  // Define all possible candidate roles
  const allCandidateRoles = [
    "Professional Player",
    "Semi-Professional Player",
    "Amateur Player",
    "High School Player",
    "College/University Player",
    "On field staff",
    "Office Staff",
  ];

  // Get job counts from database
  const jobCounts = await Job.aggregate([
    {
      $match: {
        status: "active", // Only count active jobs
      },
    },
    {
      $group: {
        _id: "$jobCategory",
        jobCount: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        role: "$_id",
        jobCount: 1,
      },
    },
  ]);

  // Create a map of role to count
  const roleCountMap = new Map<string, number>();
  jobCounts.forEach((item) => {
    roleCountMap.set(item.role, item.jobCount);
  });

  // Build result array with all roles, using 0 for missing ones
  const result = allCandidateRoles.map((role) => ({
    role,
    jobCount: roleCountMap.get(role) || 0,
  }));

  return result;
};

/**
 * Get the last 4 jobs (most recent active jobs)
 * Useful for displaying recent job postings on home page or dashboard
 * SEMI-PRIVATE: When authenticated, includes isApplied/isSaved fields
 * 
 * @param userId - Optional user ID for authenticated users
 */
const getLastFourJobs = async (userId?: string) => {
  const [jobs, savedJobIds, appliedJobIds] = await Promise.all([
    Job.find({ status: "active" })
      .sort({ createdAt: -1 })
      .limit(4)
      .populate("creator.creatorId", "firstName lastName email profileImage role")
      .lean()
      .exec(),
    // Get saved job IDs if user is authenticated
    userId
      ? SavedJob.find({ userId: new Types.ObjectId(userId) })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
    // Get applied job IDs if user is authenticated
    userId
      ? JobApply.find({ candidateId: new Types.ObjectId(userId), isDeleted: false })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);

  // Create Sets for O(1) lookup performance
  const savedJobIdSet = new Set(savedJobIds.map(s => s.jobId.toString()));
  const appliedJobIdSet = new Set(appliedJobIds.map(a => a.jobId.toString()));

  // Add isApplied and isSaved fields to each job
  await addOrganisationNames(jobs);
  const jobsWithStatus = jobs.map(job => ({
    ...job,
    isApplied: appliedJobIdSet.has(job._id.toString()),
    isSaved: savedJobIdSet.has(job._id.toString()),
  }));

  return jobsWithStatus;
};

/**
 * Get homepage featured jobs (1 Office Staff + 2 On Field Staff)
 * Returns array of 3 jobs in order: [Office Staff, On Field Staff, On Field Staff]
 * Includes fallback to other active jobs if specific categories are sparse
 * SEMI-PRIVATE: When authenticated, includes isApplied/isSaved fields
 * 
 * @param userId - Optional user ID for authenticated users
 */
const getHomepageFeaturedJobs = async (userId?: string) => {
  const [officeJob, onFieldJobs, fallbackJobs, savedJobIds, appliedJobIds] = await Promise.all([
    // 1st: latest active Office Staff job
    Job.findOne({ status: "active", jobCategory: CandidateRole.OFFICE_STAFF })
      .sort({ createdAt: -1 })
      .populate("creator.creatorId", "firstName lastName email profileImage role")
      .lean()
      .exec(),

    // 2nd & 3rd: up to 2 latest active On Field Staff jobs
    Job.find({ status: "active", jobCategory: CandidateRole.ON_FIELD_STAFF })
      .sort({ createdAt: -1 })
      .limit(2)
      .populate("creator.creatorId", "firstName lastName email profileImage role")
      .lean()
      .exec(),

    // Fallback pool in case specific categories don't have enough active jobs
    Job.find({ status: "active" })
      .sort({ createdAt: -1 })
      .limit(6)
      .populate("creator.creatorId", "firstName lastName email profileImage role")
      .lean()
      .exec(),

    // Get saved job IDs if user is authenticated
    userId
      ? SavedJob.find({ userId: new Types.ObjectId(userId) })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),

    // Get applied job IDs if user is authenticated
    userId
      ? JobApply.find({ candidateId: new Types.ObjectId(userId), isDeleted: false })
          .select("jobId")
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);

  const usedIds = new Set<string>();
  const featuredJobs: any[] = [];

  // Slot 1: Office Staff
  if (officeJob) {
    usedIds.add(officeJob._id.toString());
    featuredJobs.push({ ...officeJob, displayCategory: "Office Staff" });
  }

  // Slot 2 & 3: On Field Staff
  for (const job of onFieldJobs) {
    if (!usedIds.has(job._id.toString()) && featuredJobs.length < 3) {
      usedIds.add(job._id.toString());
      featuredJobs.push({ ...job, displayCategory: "On Field Staff" });
    }
  }

  // Gracefully fill any remaining slots from fallback active jobs
  for (const job of fallbackJobs) {
    if (featuredJobs.length >= 3) break;
    if (!usedIds.has(job._id.toString())) {
      usedIds.add(job._id.toString());
      const defaultCategory = featuredJobs.length === 0 ? "Office Staff" : "On Field Staff";
      featuredJobs.push({ ...job, displayCategory: defaultCategory });
    }
  }

  // Create Sets for O(1) lookup performance
  const savedJobIdSet = new Set(savedJobIds.map(s => s.jobId.toString()));
  const appliedJobIdSet = new Set(appliedJobIds.map(a => a.jobId.toString()));

  // Add isApplied and isSaved fields to each job
  await addOrganisationNames(featuredJobs);
  const jobsWithStatus = featuredJobs.map(job => ({
    ...job,
    isApplied: appliedJobIdSet.has(job._id.toString()),
    isSaved: savedJobIdSet.has(job._id.toString()),
  }));

  return jobsWithStatus;
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Admin: every job with its employer, for the premium switch (search + status + premium filters). */
const listForAdmin = async (query: { page?: string; limit?: string; searchTerm?: string; status?: string; premium?: string }) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const filter: Record<string, any> = {};
  if (query.status) filter.status = query.status;
  if (query.premium === "true") filter.isPremium = true;
  else if (query.premium === "false") filter.isPremium = { $ne: true };
  if (query.searchTerm) filter.jobTitle = new RegExp(escapeRegExp(query.searchTerm), "i");

  const [data, total] = await Promise.all([
    Job.find(filter)
      .select("jobTitle jobCategory position location country status isPremium applicationCount createdAt creator")
      .populate("creator.creatorId", "firstName lastName email role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Job.countDocuments(filter),
  ]);
  return { data, meta: { page, limit, total, totalPage: Math.ceil(total / limit) } };
};

/** Admin: mark or unmark a job as a premium opportunity. */
const setPremium = async (jobId: string, isPremium: boolean) => {
  if (!Types.ObjectId.isValid(jobId)) throw new AppError(StatusCodes.BAD_REQUEST, "Invalid job ID");
  const job = await Job.findByIdAndUpdate(jobId, { $set: { isPremium } }, { new: true }).lean();
  if (!job) throw new AppError(StatusCodes.NOT_FOUND, "Job not found");
  return job;
};

export const JobService = {
  listForAdmin,
  setPremium,
  createJob,
  getAllJobs,
  getActiveJobs,
  getJobById,
  getJobsByEmployer,
  getTrendingJobs,
  getExpiringJobs,
  updateJob,
  deleteJob,
  incrementApplicationCount,
  getJobsByCategories,
  getEmployerJobStats,
  bulkUpdateStatus,
  expireOldJobs,
  getJobCountsByRole,
  getLastFourJobs,
  getHomepageFeaturedJobs,
};


