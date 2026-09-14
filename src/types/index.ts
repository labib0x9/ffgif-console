export * from "./api";

import type {
  UserProfile,
  UserQuota,
  AuthLoginResponse,
  AuthSignupRequest,
  PresignedUploadResponse,
  ConversionJobRequest,
  ConversionJobResponse,
  ConversionJobStatus,
  GifItem,
  AccountShareRequest,
  TokenShareRequest,
  TokenShareResponse,
  PublicShareDetails,
  SharedGifRecord,
} from "./api";

// Backward-compatible type aliases
export type User = UserProfile & { etag?: string };
export type { UserQuota };
export type LoginPayload = { email: string; password: string };
export type LoginResponse = AuthLoginResponse;
export type SignupPayload = AuthSignupRequest;

export interface ChangePasswordPayload {
  current_password: string;
  password: string;
  confirm_password: string;
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
  confirm_password: string;
}

export type UploadPresignedResponse = PresignedUploadResponse;

export type UploadStatus = "pending" | "uploading" | "processing" | "ready" | "ok" | "failed" | string;

export interface StreamResponse {
  url: string;
  expires_in?: number;
  expire_in?: number;
}

export interface LastUploadMetadata {
  user_id?: string;
  key: string;
  stream_key?: string;
  streaming_key?: string;
  filename: string;
  content_type?: string;
  size_bytes?: number;
  duration_sec?: number;
  uploaded_at?: string;
  thumbnail_url?: string;
  location?: string;
}

export type ConvertPayload = ConversionJobRequest & {
  stream_key?: string;
};

export type ConvertJobResponse = ConversionJobResponse;

export type ConversionStatus =
  | "queued"
  | "processing"
  | "converting"
  | "done"
  | "completed"
  | "failed";

export type ConvertStatusResponse = ConversionJobStatus & {
  etag?: string;
};

export interface GifThumbnailResponse {
  thumbnail?: string;
  url?: string;
}

export interface DownloadResponse {
  url: string;
}

export type SharedGifItem = SharedGifRecord;
export type SharePayload = AccountShareRequest;

export interface CreateShareByTokenRequest {
  gif_key: string;
  email?: string;
  shared_with_email?: string;
  expire_at: string; // ISO 8601 string
}

export type CreateShareByTokenResponse = TokenShareResponse;
export type SharedGifTokenResponse = PublicShareDetails;

export interface RateLimitInfo {
  limit?: string | null;
  remaining?: string | null;
  reset?: string | null;
  retryAfter?: string | null;
}
