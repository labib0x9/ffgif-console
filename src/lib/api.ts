import type {
  UserProfile,
  UserQuota,
  AuthLoginResponse,
  AuthSignupRequest,
  PresignedUploadResponse,
  UploadStatusResponse,
  ConversionJobRequest,
  ConversionJobResponse,
  ConversionJobStatus,
  GifItem,
  GifListResponse,
  GifUpdateRequest,
  AccountShareRequest,
  TokenShareRequest,
  TokenShareResponse,
  PublicShareDetails,
  SharedGifRecord,
  FriendRequest,
  Friendship,
  FriendUser,
  ApiError,
  RateLimitInfo,
  ChangePasswordPayload,
  ResetPasswordPayload,
  LastUploadMetadata,
  ConvertPayload,
} from "@/types";

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200MB

export const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL !== undefined
    ? process.env.NEXT_PUBLIC_API_URL
    : process.env.NEXT_PUBLIC_API_BASE_URL !== undefined
      ? process.env.NEXT_PUBLIC_API_BASE_URL
      : process.env.NODE_ENV === "development"
        ? "http://127.0.0.1:8080"
        : "";

let globalAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  globalAuthToken = token;
  api.setToken(token);
}

export function getAuthToken(): string | null {
  return globalAuthToken;
}

function generateRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "req-" + Date.now().toString(36) + "-" + Math.random().toString(36).substring(2, 9);
}

export interface RequestOptions extends RequestInit {
  authed?: boolean;
  ifMatch?: string;
  skipUnauthorizedEvent?: boolean;
}

export class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    globalAuthToken = token;
  }

  getToken(): string | null {
    return this.token;
  }

  async request<T>(
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<{ data: T; headers: Headers; status: number }> {
    const headers = new Headers(options.headers || {});

    // Trace ID
    if (!headers.has("X-Request-Id")) {
      headers.set("X-Request-Id", generateRequestId());
    }

    // Auth Bearer
    const activeToken = this.token || globalAuthToken;
    if (options.authed !== false && activeToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${activeToken}`);
    }

    // If-Match for Optimistic Concurrency Control (OCC)
    if (options.ifMatch && !headers.has("If-Match")) {
      headers.set("If-Match", options.ifMatch.replace(/^"|"$/g, ""));
    }

    // Content-Type
    if (
      options.body !== undefined &&
      !(options.body instanceof FormData) &&
      !(options.body instanceof Blob) &&
      !headers.has("Content-Type")
    ) {
      headers.set("Content-Type", "application/json");
    }

    const requestUrl =
      endpoint.startsWith("http://") || endpoint.startsWith("https://")
        ? endpoint
        : `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

    let res: Response;
    try {
      res = await fetch(requestUrl, {
        ...options,
        headers,
      });
    } catch {
      const netErr: ApiError = {
        error: "Unable to connect to FFgif server. Please check your network or backend status.",
        message: "Unable to connect to FFgif server. Please check your network or backend status.",
        status: 0,
        code: 0,
        error_code: "INTERNAL_ERROR",
      };
      throw netErr;
    }

    // Rate Limiting header capture
    const rateLimitInfo: RateLimitInfo = {
      limit: res.headers.get("X-RateLimit-Limit"),
      remaining: res.headers.get("X-RateLimit-Remaining"),
      reset: res.headers.get("X-RateLimit-Reset"),
      retryAfter: res.headers.get("Retry-After"),
    };

    if (res.status === 429) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("ffgif:ratelimit", {
            detail: rateLimitInfo,
          })
        );
      }
      const retryAfter = res.headers.get("Retry-After");
      const waitMsg = retryAfter ? ` Retry in ${retryAfter} seconds.` : "";
      const err: ApiError = {
        error: `Too many requests. Rate limit reached.${waitMsg}`,
        message: `Too many requests. Rate limit reached.${waitMsg}`,
        status: 429,
        code: 429,
        error_code: "RATE_LIMITED",
        headers: res.headers,
      };
      throw err;
    }

    // Unauthorized 401 dispatch
    if (res.status === 401 && !options.skipUnauthorizedEvent && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ffgif:unauthorized"));
    }

    if (!res.ok) {
      let parsedErr: any = null;
      try {
        const text = await res.text();
        parsedErr = text ? JSON.parse(text) : {};
      } catch {
        parsedErr = { error: res.statusText };
      }

      const defaultMsg =
        res.status === 412
          ? "Precondition Failed: Resource was updated elsewhere. Please refresh."
          : res.status === 422
            ? "Validation Failed: Please verify your form inputs."
            : res.statusText || "An unexpected server error occurred.";

      const errorMessage =
        parsedErr?.error || parsedErr?.message || defaultMsg;
      const errorCode =
        parsedErr?.error_code ||
        (res.status === 412
          ? "PRECONDITION_FAILED"
          : res.status === 422
            ? "VALIDATION_FAILED"
            : undefined);

      const err: ApiError = {
        ...parsedErr,
        error: errorMessage,
        message: errorMessage,
        error_code: errorCode,
        status: res.status,
        code: res.status,
        headers: res.headers,
      };
      throw err;
    }

    // 204 No Content
    if (res.status === 204) {
      return { data: null as unknown as T, headers: res.headers, status: res.status };
    }

    // Parse JSON
    let data: T;
    try {
      const text = await res.text();
      if (!text) {
        data = {} as T;
      } else {
        try {
          data = JSON.parse(text);
        } catch {
          data = text as unknown as T;
        }
      }
    } catch {
      data = {} as T;
    }

    // Attach ETag to object data if present
    const etagHeader = res.headers.get("ETag");
    if (etagHeader && data && typeof data === "object" && !("etag" in data)) {
      (data as any).etag = etagHeader.replace(/^"|"$/g, "");
    }

    // Attach Location to object data if present
    const locationHeader = res.headers.get("Location");
    if (locationHeader && data && typeof data === "object" && !("location" in data)) {
      (data as any).location = locationHeader;
    }

    return { data, headers: res.headers, status: res.status };
  }

  // ==========================================
  // Auth Endpoints
  // ==========================================
  async signup(data: AuthSignupRequest): Promise<string> {
    const res = await this.request<string>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(data),
      authed: false,
    });
    return res.data;
  }

  async verifyEmail(token: string): Promise<void> {
    await this.request<void>(`/auth/verify?token=${encodeURIComponent(token)}`, {
      method: "GET",
      authed: false,
    });
  }

  // Alias for backward compatibility
  async verify(token: string): Promise<string> {
    await this.verifyEmail(token);
    return "ok";
  }

  async resendVerification(email: string): Promise<void> {
    await this.request<void>("/auth/verify/resend", {
      method: "POST",
      body: JSON.stringify({ email }),
      authed: false,
    });
  }

  // Alias for backward compatibility
  async resendVerify(email: string): Promise<string> {
    await this.resendVerification(email);
    return "ok";
  }

  async login(
    emailOrPayload: string | { email: string; password: string },
    pass?: string
  ): Promise<AuthLoginResponse> {
    const payload =
      typeof emailOrPayload === "object"
        ? emailOrPayload
        : { email: emailOrPayload, password: pass || "" };

    const res = await this.request<AuthLoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      authed: false,
    });
    if (res.data?.token) {
      this.setToken(res.data.token);
    }
    return res.data;
  }

  async logout(): Promise<void> {
    try {
      await this.request<void>("/auth/logout", {
        method: "POST",
        authed: true,
      });
    } finally {
      this.setToken(null);
    }
  }

  async forgotPassword(email: string): Promise<void> {
    await this.request<void>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
      authed: false,
    });
  }

  async validateResetToken(token: string): Promise<{ token: string }> {
    const res = await this.request<{ token: string }>(
      `/auth/reset?token=${encodeURIComponent(token)}`,
      {
        method: "GET",
        authed: false,
      }
    );
    return res.data;
  }

  async resetPassword(
    tokenOrPayload: string | ResetPasswordPayload,
    password?: string,
    confirmPassword?: string
  ): Promise<void> {
    const payload =
      typeof tokenOrPayload === "object"
        ? tokenOrPayload
        : {
            token: tokenOrPayload,
            password: password || "",
            confirm_password: confirmPassword || "",
          };

    await this.request<void>("/auth/reset", {
      method: "POST",
      body: JSON.stringify({
        token: payload.token,
        password: payload.password,
        confirm_password: payload.confirm_password,
      }),
      authed: false,
    });
  }

  // ==========================================
  // User & Quota Endpoints
  // ==========================================
  async getProfile(): Promise<{ profile: UserProfile; etag: string }> {
    const res = await this.request<UserProfile>("/users/profile/me");
    const etag = res.headers.get("ETag") || res.data?.updated_at || "";
    return { profile: res.data, etag };
  }

  async updateProfile(
    data: { fullname?: string; profile_pic?: string; username?: string; avatar_url?: string },
    etag?: string
  ): Promise<UserProfile> {
    const headers: Record<string, string> = {};
    if (etag) {
      headers["If-Match"] = etag.replace(/^"|"$/g, "");
    }
    const res = await this.request<UserProfile>("/users/profile/me", {
      method: "PATCH",
      headers,
      ifMatch: etag,
      body: JSON.stringify(data),
    });
    return res.data;
  }

  async getUserProfile(userId: string): Promise<UserProfile> {
    const res = await this.request<UserProfile>(`/users/${encodeURIComponent(userId)}/profile`);
    return res.data;
  }

  async getQuota(): Promise<UserQuota> {
    const res = await this.request<UserQuota>("/users/me/quota");
    return res.data;
  }

  async changePassword(
    currentOrPayload: string | ChangePasswordPayload,
    newPassword?: string,
    confirmPassword?: string
  ): Promise<void> {
    const payload =
      typeof currentOrPayload === "object"
        ? currentOrPayload
        : {
            current_password: currentOrPayload,
            password: newPassword || "",
            confirm_password: confirmPassword || "",
          };

    await this.request<void>("/users/change-password", {
      method: "PATCH",
      body: JSON.stringify(payload),
      skipUnauthorizedEvent: true,
    });
  }

  async deleteAccount(password: string): Promise<void> {
    await this.request<void>("/users/me", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    });
  }

  // ==========================================
  // Uploads & Conversion Jobs
  // ==========================================
  async requestUploadSlot(filename: string): Promise<PresignedUploadResponse> {
    const res = await this.request<PresignedUploadResponse>("/uploads", {
      method: "POST",
      body: JSON.stringify({ filename }),
    });
    return res.data;
  }

  // Alias for backward compatibility
  async createUpload(filename: string): Promise<PresignedUploadResponse> {
    return this.requestUploadSlot(filename);
  }

  async directUploadToMinIO(
    uploadUrl: string,
    file: File | Blob,
    onProgress?: (percent: number) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl, true);
      xhr.setRequestHeader("Content-Type", file.type || "video/mp4");

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percent = Math.round((event.loaded / event.total) * 100);
            onProgress(percent);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject({
            status: xhr.status,
            code: xhr.status,
            message: `Direct upload to storage failed with status ${xhr.status}`,
            error: `Direct upload to storage failed with status ${xhr.status}`,
          });
        }
      };

      xhr.onerror = () => {
        reject({
          status: 0,
          code: 0,
          message: "Network error during direct storage upload",
          error: "Network error during direct storage upload",
        });
      };

      xhr.send(file);
    });
  }

  // Alias for backward compatibility
  async uploadToPresignedUrl(
    uploadUrl: string,
    file: File,
    onProgress?: (progressPercent: number) => void
  ): Promise<void> {
    return this.directUploadToMinIO(uploadUrl, file, onProgress);
  }

  async getUploadStatus(key: string): Promise<UploadStatusResponse> {
    const res = await this.request<UploadStatusResponse>(
      `/uploads/${encodeURIComponent(key)}/status`
    );
    return res.data;
  }

  async getVideoStreamUrl(key: string): Promise<string> {
    const res = await this.request<{ url: string; expires_in?: number }>(
      `/uploads/${encodeURIComponent(key)}/stream`
    );
    return res.data.url;
  }

  // Alias for backward compatibility
  async getStreamUrl(keyOrPath: string): Promise<{ url: string; expires_in?: number }> {
    const path =
      keyOrPath.startsWith("/") ||
      keyOrPath.startsWith("http://") ||
      keyOrPath.startsWith("https://")
        ? keyOrPath
        : `/uploads/${encodeURIComponent(keyOrPath)}/stream`;
    const res = await this.request<{ url: string; expires_in?: number }>(path);
    return res.data;
  }

  async getStreamFromLocation(locationPath: string): Promise<{ url: string; expires_in?: number }> {
    return this.getStreamUrl(locationPath);
  }

  async getLastUpload(): Promise<LastUploadMetadata> {
    const res = await this.request<LastUploadMetadata>("/uploads/last");
    return res.data;
  }

  async createConversionJob(params: ConversionJobRequest): Promise<ConversionJobResponse> {
    const res = await this.request<ConversionJobResponse>("/jobs", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return res.data;
  }

  // Alias for backward compatibility
  async convert(payload: ConvertPayload): Promise<ConversionJobResponse> {
    const key = payload.stream_key || payload.upload_key;
    const body: ConversionJobRequest = {
      upload_key: key,
      start_time: payload.start_time,
      end_time: payload.end_time,
      width: payload.width,
      fps: payload.fps,
      loop: payload.loop,
    };
    return this.createConversionJob(body);
  }

  async getJobStatus(jobId: string): Promise<ConversionJobStatus> {
    const res = await this.request<ConversionJobStatus>(
      `/jobs/${encodeURIComponent(jobId)}/status`
    );
    return res.data;
  }

  // Alias for backward compatibility
  async getConvertStatus(jobId: string): Promise<ConversionJobStatus> {
    return this.getJobStatus(jobId);
  }

  async pollUploadStatus(
    key: string,
    {
      intervalMs = 1200,
      maxAttempts = 40,
      signal,
    }: { intervalMs?: number; maxAttempts?: number; signal?: AbortSignal } = {}
  ): Promise<UploadStatusResponse> {
    let attempts = 0;
    while (attempts < maxAttempts) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      const data = await this.getUploadStatus(key);
      if (data.status === "ready" || data.status === "ok") return data;
      if (data.status === "failed") {
        throw {
          status: 500,
          code: 500,
          message: "Video preprocessing failed on server",
          error: "Video preprocessing failed on server",
        };
      }
      attempts++;
      await new Promise((res) => setTimeout(res, intervalMs));
    }
    throw {
      status: 408,
      code: 408,
      message: "Upload processing timeout",
      error: "Upload processing timeout",
    };
  }

  async pollConversion(
    jobId: string,
    {
      onStatus,
      intervalMs = 1500,
      signal,
    }: {
      onStatus?: (
        status: "queued" | "processing" | "done" | "completed" | "failed",
        progress?: number
      ) => void;
      intervalMs?: number;
      signal?: AbortSignal;
    } = {}
  ): Promise<ConversionJobStatus> {
    return new Promise((resolve, reject) => {
      let timer: NodeJS.Timeout | null = null;
      let settled = false;

      const cleanup = () => {
        settled = true;
        if (timer) clearTimeout(timer);
      };

      const poll = async () => {
        if (settled || signal?.aborted) return;
        try {
          const res = await this.getJobStatus(jobId);
          if (settled || signal?.aborted) return;

          onStatus?.(res.status, res.progress);

          if (res.status === "done" || res.status === "completed") {
            cleanup();
            resolve(res);
          } else if (res.status === "failed") {
            cleanup();
            reject({
              status: 500,
              code: 500,
              message: "GIF conversion failed during processing.",
              error: "GIF conversion failed during processing.",
              ...res,
            });
          } else {
            timer = setTimeout(poll, intervalMs);
          }
        } catch (err) {
          if (settled || signal?.aborted) return;
          cleanup();
          reject(err);
        }
      };

      if (signal) {
        signal.addEventListener("abort", () => {
          cleanup();
          reject(new DOMException("Aborted", "AbortError"));
        });
      }

      timer = setTimeout(poll, 100);
    });
  }

  // ==========================================
  // GIF Management
  // ==========================================
  async getMyGifs(
    status: string = "all",
    page: number = 1,
    limit: number = 20
  ): Promise<GifListResponse> {
    const res = await this.request<GifListResponse>(
      `/gifs/me?status=${encodeURIComponent(status)}&page=${page}&limit=${limit}`
    );
    return res.data;
  }

  // Alias for backward compatibility
  async listGifs(status?: "all" | "public" | "private" | string): Promise<GifListResponse | GifItem[]> {
    const query = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
    const res = await this.request<GifListResponse | GifItem[]>(`/gifs/me${query}`);
    return res.data;
  }

  async getUserGifs(userId: string): Promise<GifItem[]> {
    const res = await this.request<GifItem[]>(`/gifs/user/${encodeURIComponent(userId)}`);
    return res.data;
  }

  async getRecentGifs(): Promise<GifItem[]> {
    const res = await this.request<GifItem[]>("/gifs/me/recents");
    return res.data;
  }

  async getGifByKey(key: string): Promise<{ gif: GifItem; etag: string }> {
    const res = await this.request<GifItem>(`/gifs/me/${encodeURIComponent(key)}`);
    const etag = res.headers.get("ETag") || res.data?.updated_at || "";
    return { gif: res.data, etag };
  }

  // Alias for backward compatibility
  async getGif(key: string): Promise<GifItem> {
    const res = await this.getGifByKey(key);
    return res.gif;
  }

  async updateGif(
    key: string,
    updates: GifUpdateRequest,
    etag?: string
  ): Promise<GifItem> {
    const headers: Record<string, string> = {};
    if (etag) {
      headers["If-Match"] = etag.replace(/^"|"$/g, "");
    }
    const res = await this.request<GifItem>(`/gifs/me/${encodeURIComponent(key)}`, {
      method: "PATCH",
      headers,
      ifMatch: etag,
      body: JSON.stringify(updates),
    });
    return res.data;
  }

  // Alias for backward compatibility
  async updateGifVisibility(
    key: string,
    patch: { status: "public" | "private" | string } | GifUpdateRequest,
    etag?: string
  ): Promise<GifItem> {
    return this.updateGif(key, patch, etag);
  }

  async deleteGif(key: string): Promise<void> {
    await this.request<void>(`/gifs/me/${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
  }

  async getGifDownloadUrl(key: string): Promise<string> {
    const res = await this.request<{ url?: string; download_url?: string } | string>(
      `/gifs/me/${encodeURIComponent(key)}/download`
    );
    if (typeof res.data === "string") return res.data;
    return res.data?.url || res.data?.download_url || "";
  }

  // Alias for backward compatibility
  async getDownloadUrl(key: string): Promise<{ url: string }> {
    const url = await this.getGifDownloadUrl(key);
    return { url };
  }

  async getGifThumbnailUrl(key: string): Promise<string> {
    const res = await this.request<{ url?: string; thumbnail?: string } | string>(
      `/gifs/me/${encodeURIComponent(key)}/thumbnail`
    );
    if (typeof res.data === "string") return res.data;
    return res.data?.url || res.data?.thumbnail || "";
  }

  // Alias for backward compatibility
  async getGifThumbnail(key: string): Promise<{ thumbnail: string; url: string }> {
    const url = await this.getGifThumbnailUrl(key);
    return { thumbnail: url, url };
  }

  async saveRecentGif(key: string, etag?: string): Promise<void> {
    try {
      await this.updateGif(key, { persist: true }, etag);
    } catch {
      await this.request<void>(`/gifs/me/recents/${encodeURIComponent(key)}/save`, {
        method: "POST",
      });
    }
  }

  // ==========================================
  // Share APIs (Account & Public Token)
  // ==========================================
  async shareWithAccount(
    gifKey: string,
    recipientEmail: string,
    expireAt: Date | string
  ): Promise<void> {
    const isoDate = typeof expireAt === "string" ? expireAt : expireAt.toISOString();
    await this.request<void>(`/gifs/me/${encodeURIComponent(gifKey)}/shares`, {
      method: "POST",
      body: JSON.stringify({
        shared_with: recipientEmail,
        expire_at: isoDate,
      }),
    });
  }

  // Alias for backward compatibility
  async shareGif(key: string, payload: AccountShareRequest): Promise<void> {
    return this.shareWithAccount(key, payload.shared_with, payload.expire_at);
  }

  async listSharedGifs(): Promise<SharedGifRecord[]> {
    const res = await this.request<SharedGifRecord[]>("/gifs/me/shares");
    return res.data;
  }

  async revokeShare(gifKey: string, shareWithId: string): Promise<void> {
    await this.request<void>(
      `/gifs/me/${encodeURIComponent(gifKey)}/shares/${encodeURIComponent(shareWithId)}`,
      {
        method: "DELETE",
      }
    );
  }

  async createPublicShareToken(data: TokenShareRequest): Promise<TokenShareResponse> {
    const res = await this.request<TokenShareResponse>("/s", {
      method: "POST",
      body: JSON.stringify(data),
    });
    return res.data;
  }

  // Alias for backward compatibility
  async createShareToken(payload: {
    gif_key: string;
    email?: string;
    shared_with_email?: string;
    expire_at: string;
  }): Promise<TokenShareResponse> {
    return this.createPublicShareToken({
      gif_key: payload.gif_key,
      shared_with_email: payload.shared_with_email || payload.email || "",
      expire_at: payload.expire_at,
    });
  }

  async getPublicShareByToken(token: string): Promise<PublicShareDetails> {
    const res = await this.request<PublicShareDetails>(`/s/${encodeURIComponent(token)}`, {
      authed: false,
    });
    return res.data;
  }

  // Alias for backward compatibility
  async getSharedGifByToken(token: string): Promise<PublicShareDetails> {
    return this.getPublicShareByToken(token);
  }

  async getPublicShareDownload(token: string): Promise<string> {
    const res = await this.request<{ url: string }>(
      `/s/${encodeURIComponent(token)}/download`,
      {
        authed: false,
      }
    );
    return res.data.url;
  }

  // ==========================================
  // Friendship APIs (Social Features)
  // ==========================================
  async sendFriendRequest(receiverId: string): Promise<Friendship> {
    const res = await this.request<Friendship>("/friends/requests", {
      method: "POST",
      body: JSON.stringify({ receiver_id: receiverId }),
    });
    return res.data;
  }

  async listPendingFriendRequests(): Promise<FriendUser[]> {
    const res = await this.request<FriendUser[]>("/friends/requests");
    return res.data;
  }

  async acceptFriendRequest(friendshipId: string): Promise<Friendship> {
    const res = await this.request<Friendship>(
      `/friends/requests/${encodeURIComponent(friendshipId)}`,
      {
        method: "PATCH",
      }
    );
    return res.data;
  }

  async rejectFriendRequest(friendshipId: string): Promise<void> {
    await this.request<void>(
      `/friends/requests/${encodeURIComponent(friendshipId)}`,
      {
        method: "DELETE",
      }
    );
  }

  async listFriends(): Promise<FriendUser[]> {
    const res = await this.request<FriendUser[]>("/friends");
    return res.data;
  }

  async removeFriend(friendshipId: string): Promise<void> {
    await this.request<void>(`/friends/${encodeURIComponent(friendshipId)}`, {
      method: "DELETE",
    });
  }
}

export const api = new ApiClient();
export default api;
