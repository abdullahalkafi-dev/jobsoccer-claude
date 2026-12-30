import type { TPublicQuality } from "@/features/profileQuality/types";
export interface Video {
  url: string;
  duration: number;
  title: string;
  uploadedAt: string;
  _id: string;
  kind?: "Interview" | "Methodology" | "Highlights";
  /** The first 60 seconds only, for a viewer without access. */
  isPreview?: boolean;
  captionsUrl?: string;
  captions?: Partial<Record<"en" | "es" | "fr", string>> | null;
}

export interface Height {
  size: number;
  unit: string;
}

export interface Weight {
  size: number;
  unit: string;
}

export interface Profile {
  _id: string;
  dateOfBirth: string;
  /** Players only: sent instead of the birth date to viewers without access. */
  age?: number;
  placeOfBirth: string;
  nationality: string;
  phoneNumber: string;
  gender: string;
  height: Height;
  currentClub: string;
  category: string;
  position: string;
  agent: string;
  socialMedia?: string;
  satOrAct: string;
  level?: string;
  availability: string;
  weight: Weight;
  collegeOrUniversity: string;
  foot: string;
  league: string;
  schoolName: string;
  diploma: string;
  gpa: string;
  country: string;
  videos: Video[];
  /** Mini profile only: a video exists, but it opens after access is accepted. */
  hasVideo?: boolean;
  videoKinds?: string[];
  highlightsLink?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ICandidate {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  profileImage: string | null;
  userType: string;
  profile: Profile;
  /** False: the server sent only the mini profile (the candidate has not accepted an access request). */
  hasFullAccess?: boolean;
  isAdminVerified?: boolean;
  availabilityStatus?: "available" | "paused";
  /** Stars + level only; the number stays private to the candidate. */
  profileQuality?: TPublicQuality | null;
  interviewScore?: number | null;
  isShortlisted?: boolean;
  friendRequestStatus?: {
    status: "pending" | "accepted" | "rejected";
    type: "sent" | "received";
  } | null;
  followerCount?: number;
  isFollowing?: boolean;
}

export interface IEmployer {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  profileImage: string | null;
  userType: "employer";
  profile: {
    _id: string;
    highSchoolName?: string;
    collegeOrUniversityName?: string;
    companyName?: string;
    socialMedia?: string;
    nationality?: string;
    country: string;
    address: string;
    founded: string;
    clubName: string;
    phoneNumber: string;
    location: string;
    level: string;
    website: string;
    clubContact: string;
    fifaLicenseNumber?: string;
    clubDescription: string;
    __v: number;
  };
  activeJobCount: number;
  followerCount: number;
  isFollowing?: boolean;
}

// Friend can be either a Candidate or Employer with their status indicators
export type IFriend = (ICandidate | IEmployer) & {
  friendshipDate?: string;
};

export interface IFriendsResponse {
  success: boolean;
  message: string;
  meta: {
    page: number;
    limit: number;
    totalPage: number;
    total: number;
  };
  data: IFriend[];
  requestId: string;
}
