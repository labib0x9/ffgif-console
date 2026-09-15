export * from "./api";

import type { UserProfile } from "./api";

export type User = UserProfile & { etag?: string };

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

export interface LastUploadMetadata {
  user_id?: string;
  key: string;
  filename: string;
  content_type?: string;
  size_bytes?: number;
  duration_sec?: number;
  uploaded_at?: string;
  thumbnail_url?: string;
  location?: string;
}

export type ConversionStatus =
  | "queued"
  | "processing"
  | "converting"
  | "done"
  | "completed"
  | "failed";

export interface RateLimitInfo {
  limit?: string | null;
  remaining?: string | null;
  reset?: string | null;
  retryAfter?: string | null;
}
