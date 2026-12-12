export type UUID = string;

export type YokalRestaurantApplication = {
  id: UUID;
  applicantID: UUID;
  restaurantID?: UUID | null;
  restaurantName: string;
  cuisine: string;
  neighborhood: string;
  address: string;
  city: string;
  state?: string;
  summary: string;
  applicationType?: "new" | "claim";
  targetRestaurantID?: UUID | null;
  proofRole?: string | null;
  proofBusinessEmail?: string | null;
  proofBusinessPhone?: string | null;
  proofWebsiteURL?: string | null;
  proofDocumentURL?: string | null;
  proofDetails?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewerNotes?: string | null;
  reviewedBy?: UUID | null;
  reviewedAt?: string | null;
  applicant?: {
    username?: string;
    display_name?: string;
    home_city?: string | null;
  } | null;
  submittedAt: string;
  updatedAt: string;
};

export type ScrollsUser = {
  id: UUID;
  username: string;
  displayName?: string;
  display_name?: string;
  bio?: string;
  avatarRef?: string;
  avatar_ref?: string;
  avatarProvider?: string;
  avatar_provider?: string;
  avatarBucket?: string;
  avatar_bucket?: string;
  avatarObjectKey?: string;
  avatar_object_key?: string;
  avatarVideoRef?: string | null;
  avatar_video_ref?: string | null;
  signatureRef?: string | null;
  signature_ref?: string | null;
  isVerified?: boolean;
  is_verified?: boolean;
  isFounder?: boolean;
  is_founder?: boolean;
  subscriptionPlan?: string | null;
  subscription_plan?: string | null;
  pinnedPostID?: string | null;
  pinned_post_id?: string | null;
  homeCity?: string | null;
  home_city?: string | null;
  websiteURL?: string | null;
  website_url?: string | null;
  venmoURL?: string | null;
  venmo_url?: string | null;
  cashAppURL?: string | null;
  cashappURL?: string | null;
  cashapp_url?: string | null;
  updatedAt?: string | null;
  updated_at?: string | null;
  writeVersion?: string | null;
};

export type UploadToken = {
  provider: string;
  bucket: string;
  objectKey: string;
  contentType: string;
  uploadURL: string;
  publicURL: string;
  maxBytes?: number;
  expiresAt?: string;
  requiredHeaders?: Record<string, string>;
};

export type ProfileUpdate = {
  displayName?: string;
  bio?: string;
  websiteURL?: string | null;
  homeCity?: string | null;
  venmoURL?: string | null;
  cashAppURL?: string | null;
  avatarProvider?: string;
  avatarBucket?: string;
  avatarObjectKey?: string;
  expectedWriteVersion?: string;
};

export type ScrollsPost = {
  id: UUID;
  anglesPostID?: string;
  angles_post_id?: string;
  type: "text" | "photo" | "video" | "audio" | "article" | "rescroll" | string;
  caption?: string | null;
  textBody?: string | null;
  text_body?: string | null;
  websiteURL?: string | null;
  website_url?: string | null;
  locationCity?: string | null;
  location_city?: string | null;
  assetRef?: string | null;
  asset_ref?: string | null;
  assetProvider?: string | null;
  asset_provider?: string | null;
  assetBucket?: string | null;
  asset_bucket?: string | null;
  assetObjectKey?: string | null;
  asset_object_key?: string | null;
  coverImageRef?: string | null;
  cover_image_ref?: string | null;
  coverProvider?: string | null;
  cover_provider?: string | null;
  coverBucket?: string | null;
  cover_bucket?: string | null;
  coverObjectKey?: string | null;
  cover_object_key?: string | null;
  aspectRatio?: number | null;
  aspect_ratio?: number | null;
  createdAt?: string;
  created_at?: string;
  author?: ScrollsUser;
  user?: ScrollsUser;
  rescrollOrigin?: RescrollOrigin | null;
  rescroll_origin?: RescrollOrigin | null;
  quoteText?: string | null;
  quote_text?: string | null;
  comments?: unknown[];
  mediaPreview?: {
    type?: string;
    photo?: { fileURL?: string; url?: string; aspectRatio?: number };
    video?: { url?: string; aspectRatio?: number };
    audio?: { url?: string };
    text?: { cachedText?: string };
  };
};

export type RescrollOrigin = {
  postID: string;
  user?: ScrollsUser;
  caption?: string | null;
  websiteURL?: string | null;
  timestamp?: string;
};

export type ScrollsComment = {
  id: UUID;
  author: ScrollsUser;
  body: string;
  createdAt?: string;
  created_at?: string;
  likedBy?: UUID[];
  liked_by?: UUID[];
  replies?: ScrollsComment[];
};

export type ScrollsCircleMember = {
  id: string;
  user: ScrollsUser;
  status?: string;
};

export type ScrollsCircleMessage = {
  id: string;
  user: ScrollsUser;
  /** Current text uses the plain: prefix. Legacy device-encrypted text may be unavailable. */
  encryptedText?: string;
  createdAt?: string;
  sharedPostID?: string | null;
  voiceObjectKey?: string | null;
  voiceDurationSeconds?: number | null;
  expiresAt?: string | null;
};

export type ScrollsCircle = {
  id: string;
  requestState?: "incoming" | "outgoing" | null;
  unread?: boolean;
  direct?: boolean;
  name?: string;
  avatarRef?: string | null;
  members?: ScrollsCircleMember[];
  messages?: ScrollsCircleMessage[];
  createdAt?: string;
};

export type ScrollsLiveSession = {
  id: string;
  ownerUserID?: string;
  playbackURL?: string;
  iframePlaybackURL?: string | null;
  startedAt?: string | null;
  title?: string | null;
  tipGoal?: number | null;
  mode?: string | null;
  hasViewerPassword?: boolean;
};

export type ScrollsMoment = {
  id: string;
  user: ScrollsUser;
  videoRef?: string;
  createdAt?: string;
  expiresAt?: string;
  liveSession?: ScrollsLiveSession | null;
  viewCount?: number;
  hasViewed?: boolean;
};

export type AuthSession = {
  token: string;
  refresh_token?: string;
  refreshToken?: string;
  user: ScrollsUser;
};

export type SignupPayload = {
  username: string;
  email: string;
  password: string;
  dateOfBirth: string;
  accountType?: "personal" | "business";
  parentalControls?: Record<string, unknown>;
};

export type FeedResponse = {
  posts?: ScrollsPost[];
  items?: ScrollsPost[];
  nextCursor?: string | null;
  next_cursor?: string | null;
};

export type SearchPostsResponse = {
  relevant?: ScrollsPost[];
  recent?: ScrollsPost[];
};

export type CreatePostResponse = {
  ok: boolean;
  id?: UUID;
  idempotent?: boolean;
};

export type ScrollsNotification = {
  id: UUID;
  userID: UUID;
  type: string;
  title: string;
  message: string;
  actorID?: UUID | null;
  objectID?: UUID | null;
  createdAt: string;
  isRead: boolean;
};

export type NotificationsResponse = {
  items: ScrollsNotification[];
  nextCursor?: string | null;
};

export type AdSubmissionPost = {
  id: UUID;
  type: ScrollsPost["type"];
  caption?: string | null;
  textBody?: string | null;
  websiteURL?: string | null;
  locationCity?: string | null;
  assetRef?: string | null;
  assetProvider?: string | null;
  assetBucket?: string | null;
  assetObjectKey?: string | null;
  coverImageRef?: string | null;
  coverProvider?: string | null;
  coverBucket?: string | null;
  coverObjectKey?: string | null;
  aspectRatio?: number | null;
  reportCount?: number;
  createdAt?: string;
};

export type AdSubmission = {
  id: UUID;
  postID: UUID;
  businessUserID: UUID;
  targetCity?: string | null;
  campaignType?: string | null;
  websiteURL?: string | null;
  status: "pending" | "approved" | "rejected" | "paused" | string;
  moderationState?: string | null;
  moderationNotes?: string | null;
  reviewNotes?: string | null;
  reviewedBy?: UUID | null;
  reviewedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  post?: AdSubmissionPost | null;
  businessUser?: ScrollsUser | null;
  reviewer?: ScrollsUser | null;
};

export type AdDeliveryItem = {
  submission: AdSubmission;
  post: AdSubmissionPost;
  businessUser?: ScrollsUser | null;
};

export type CuratedAdSlot = {
  slotIndex: number;
  submissionID?: UUID | null;
  postID?: UUID | null;
};
