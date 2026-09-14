// ==========================================
// User & Auth Types
// ==========================================
export interface UserProfile {
  username: string;
  fullname: string;
  email: string;
  avatar_url: string;
  verified: boolean;
  updated_at: string; // ISO RFC3339 (Used as ETag value)
}

export interface UserQuota {
  id: number;
  user_id: string;
  used_bytes: number;
  total_bytes: number;
  gif_count: number;
  gif_limit: number; // Max GIF limit (0 = unlimited)
}

export interface AuthLoginResponse {
  id: string;
  token: string;
}

export interface AuthSignupRequest {
  username: string;
  fullname: string;
  email: string;
  password: string;
  confirm_password: string;
}

// ==========================================
// Upload & Conversion Job Types
// ==========================================
export interface PresignedUploadResponse {
  upload_url: string;
  key: string;
  expires_in: number;
}

export interface UploadStatusResponse {
  key: string;
  status: "uploading" | "ready" | "failed" | string;
  location?: string;
  stream_key?: string;
  streaming_key?: string;
}

export interface ConversionJobRequest {
  upload_key: string;
  start_time: number; // >= 0.0
  end_time: number; // > start_time
  width: number; // 100 - 1920 (e.g. 480, 640)
  fps: number; // 1 - 30 (e.g. 15, 24)
  loop: boolean; // default: true
}

export interface ConversionJobResponse {
  job_id: string;
  status: "queued" | string;
  location?: string;
}

export interface ConversionJobStatus {
  job_id: string;
  status: "queued" | "processing" | "done" | "completed" | "failed";
  gif_id?: string; // Populated when status === 'done' / 'completed'
  progress: number; // 0 to 100
  updated_at: string;
}

// ==========================================
// GIF Types
// ==========================================
export interface GifItem {
  key: string;
  name?: string;
  status?: string;
  persist?: boolean;
  url: string;
  thumbnail_url?: string;
  download?: number;
  file_size_bytes?: number;
  width?: number;
  height?: number;
  duration_seconds?: number;
  is_public?: boolean;
  created_at: string;
  updated_at?: string;
  etag?: string;
}

export interface GifListResponse {
  data: GifItem[];
  total: number;
  page: number;
  limit: number;
}

export interface GifUpdateRequest {
  name?: string;
  is_public?: boolean;
  persist?: boolean;
  status?: string;
}

// ==========================================
// Share Types
// ==========================================
export interface AccountShareRequest {
  shared_with: string; // Recipient registered user's email
  expire_at: string; // ISO 8601 future date
}

export interface TokenShareRequest {
  gif_key: string;
  shared_with_email: string;
  expire_at: string; // ISO 8601 future date
}

export interface TokenShareResponse {
  token: string;
  share_url: string; // Public share link: /s/{token}
}

export interface PublicShareDetails {
  gif_key: string;
  name: string;
  url: string;
  thumbnail_url: string;
  expires_at?: string | null;
  created_at: string;
}

export interface SharedGifRecord {
  id: string;
  name: string;
  url: string;
  thumbnail_url: string;
  gif_key: string;
  owner_id: string;
  shared_with: string;
  expires_at?: string;
}

// ==========================================
// Friend Types
// ==========================================
export interface FriendRequest {
  receiver_id: string;
}

export interface Friendship {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
  created_at: string;
  updated_at: string;
}

export interface FriendUser {
  user_id: string;
  username: string;
  fullname: string;
  status: "pending" | "accepted";
  created_at: string;
}

// ==========================================
// Error Structure
// ==========================================
export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "BAD_REQUEST"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "PRECONDITION_FAILED"
  | "AUTH_INVALID_CREDENTIALS"
  | "AUTH_USER_NOT_VERIFIED"
  | "AUTH_USER_EXISTS"
  | "AUTH_USER_NOT_FOUND"
  | "AUTH_RESET_TOKEN_INVALID"
  | "AUTH_VERIFY_TOKEN_INVALID"
  | "GIF_NOT_FOUND"
  | "GIF_FORBIDDEN"
  | "JOB_NOT_FOUND"
  | "SHARE_NOT_FOUND"
  | "SHARE_FORBIDDEN"
  | string;

export interface ApiError {
  error?: string;
  message?: string;
  error_code?: ApiErrorCode;
  status?: number;
  code?: number;
  headers?: Headers;
  detail?: unknown;
}
