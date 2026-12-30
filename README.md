# FFgif - Next.js Frontend Studio

A high-performance, modern Web Application frontend for **FFgif** — an asynchronous video-to-GIF conversion and media management platform. Built with **Next.js 15+ (App Router)**, **TypeScript**, **Tailwind CSS**, and **Lucide Icons**.

---

## 🌟 Key Features

- **Direct-to-Storage Uploads**: Uploads video files (`.mp4`, `.mov`, `.webm`, `.avi`) directly to MinIO S3 object storage via presigned `PUT` URLs with real-time percentage progress indicators.
- **Precision Video Trimmer**: Interactive dual-handle range timeline synchronized with an HTML5 video player, time display in `00:00.00` format, and loop slice playback preview.
- **Granular Conversion Controls**: Customizable framerate (1–30 FPS with quality badges), width resolution (100px–1920px with presets like 240p, 480p, 720p, 1080p), and infinite loop toggle.
- **Asynchronous Polling Engine**: Polls background conversion jobs (`POST /convert` ➔ `GET /convert/{jobId}/status` ➔ `GET /v1/gifs/me/{id}`) with animated state transitions (`Queued` ➔ `Converting` ➔ `Completed`).
- **Complete GIF Library**: Filter by `All`, `Public`, `Private`, and `Recent Conversions` with real-time search, sorting, and hover-to-play animation.
- **Granular User-to-User Sharing**: Share GIFs by email with preset (1h, 24h, 7d, 30d) or custom expiration dates, live countdown timers, and single-click access revocation.
- **Visual Quota Monitoring**: Live storage capacity meters and active GIF counters.
- **Full Authentication Lifecycle**: Signup with live password complexity validation, email verification with resend support, login with demo prefill helper, password reset, and Redis blocklist logout.

---

## 🛠 Tech Stack

- **Framework**: [Next.js 15 (App Router)](https://nextjs.org/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with custom dark glassmorphism design tokens
- **Icons**: [Lucide Icons](https://lucide.dev/)
- **Linter**: [Oxlint](https://oxc.rs/)

---

## 🚀 Getting Started (Run Locally)

### Prerequisites

Ensure you have the following installed on your machine:
- **Node.js**: v18.18.0 or later (v20+ recommended)
- **npm**: v9+ (or `pnpm` / `yarn`)
- **FFgif Backend**: Running locally on `http://localhost:8080` (Go backend with RabbitMQ, Redis, and MinIO storage on `http://localhost:9000`)

---

### Step 1: Install Dependencies

In the project root directory, install all required dependencies:

```bash
npm install
```

---

### Step 2: Configure Environment Variables

Create a `.env.local` file in the root directory (or use default configuration):

```bash
touch .env.local
```

Add your backend API base URL:

```env
# URL where your FFgif Go backend server is running
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080
```

> **Note**: `NEXT_PUBLIC_API_BASE_URL` is required. The frontend and the API are deployed separately, so requests always go to this URL. It is read at build time.

---

### Step 3: Start the Development Server

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 📦 Generating Static `dist/` for Go Backend

The project is configured with `output: "export"` and `distDir: "dist"` in `next.config.mjs`. When built, it outputs all static HTML, CSS, JavaScript, and asset files directly into the **`dist/`** directory, which can be embedded or served directly by your Go backend.

### 1. Build the `dist/` Folder

Run:

```bash
npm run build
```

This compiles all routes into pure HTML/CSS/JS files inside `./dist`:
- `dist/index.html` (Landing page)
- `dist/studio.html` (Video Studio & Trimmer)
- `dist/library.html` (GIF Library)
- `dist/shared.html` (Shared Hub)
- `dist/settings.html` (Settings & Quotas)
- `dist/login.html` & `dist/signup.html` (Authentication)
- `dist/verify.html`, `dist/forgot-password.html`, `dist/reset-password.html`
- `dist/_next/` (JavaScript & CSS bundles)

---

### 2. Deploying `dist/`

The frontend is deployed on its own, separately from the Go API (which serves only the API). `dist/` is plain static files: put it on any static host (nginx, S3 + CloudFront, Netlify, Cloudflare Pages, `npx serve dist`, …).

- Every route is a static page, so the host needs no rewrite rules. Pages with a parameter take it from the query string: `/s?token=…` (shared GIF) and `/user?id=…` (profile).
- Set `NEXT_PUBLIC_API_BASE_URL` to the API's URL **at build time**. It is baked into the bundle and is required, because the API is on another origin.
- On the backend:
  - add the frontend's origin to `MINIO_API_CORS_ALLOW_ORIGIN`, for both API calls and direct uploads to MinIO;
  - set `APP_PUBLIC_URL` to the frontend's origin. Email links open `/verify?token=…`, `/reset-password?token=…` and `/s?token=…` there.

---

## 🏗 Scripts & Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server on `http://localhost:3000` with Hot Module Replacement (HMR) |
| `npm run build` | Exports the static production build directly to the **`dist/`** directory for Go backend integration |
| `npm run start` | Starts the Next.js production server (if running standalone with Node.js) |
| `npm run lint` | Runs `oxlint` to perform fast static analysis across all files |

---

## 📁 Project Architecture & Route Map

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx             # Sign in with demo prefill & unverified account CTA
│   │   ├── signup/page.tsx            # Sign up with real-time requirements checklist
│   │   ├── verify/page.tsx            # Reads ?token= & ?email=, auto-verifies & resends email
│   │   ├── forgot-password/page.tsx   # Request reset password email
│   │   └── reset-password/page.tsx    # Sets new password using ?token=
│   ├── auth/
│   │   ├── verify/page.tsx            # Alias matching backend email templates (/auth/verify?token=...)
│   │   └── reset/page.tsx             # Alias matching backend email templates (/auth/reset?token=...)
│   ├── (dashboard)/
│   │   ├── layout.tsx                 # Protected Dashboard shell, Sidebar & Topbar with Quota pill
│   │   ├── studio/page.tsx            # Upload -> 60s Trimmer -> Settings -> Convert -> Results
│   │   ├── library/page.tsx           # GIF Library grid, paginated loading, search, sort, filter tabs
│   │   ├── shared/page.tsx            # Shared Hub (direction-aware: "You shared" vs "Shared with you")
│   │   ├── friends/page.tsx           # Friends hub, pending requests, user ID copy & discovery
│   │   ├── settings/page.tsx          # User profile, password update, quota meters, danger zone
│   │   └── user/page.tsx              # Public user profile & GIF showcase (/user?id=…)
│   ├── s/
│   │   └── page.tsx                   # Shared GIF viewer (/s?token=…) & token entry portal
│   ├── layout.tsx                     # Global Root Layout (Providers, Metadata, Viewport)
│   ├── page.tsx                       # High-converting Landing Page with Hero & Interactive Demo
│   ├── globals.css                    # Tailwind CSS, custom dark theme, glassmorphism
│   └── providers.tsx                  # ToastProvider and AuthProvider wrapper
├── components/
│   ├── auth/                          # AuthCard container with ambient neon effects
│   ├── layout/                        # Sidebar and Topbar navigation components
│   ├── library/                       # GifCard, GifDetailModal, ShareModal (with token share link generation)
│   ├── shared/                        # SharedGifTokenClient (authenticated expiring link viewer)
│   ├── studio/                        # UploadDropzone, VideoTrimmer (60s max), ConversionSettings (quota guard),
│   │                                  # ConvertingModal, GifResultViewer
│   └── ui/                            # Button, Input, Badge, Modal, ProgressBar, ConfirmModal
├── context/
│   ├── AuthContext.tsx                # Reactive auth, user profile & quota state
│   ├── ToastContext.tsx               # Floating glassmorphic toast notification system
│   └── index.ts                       # Context barrel exports
├── lib/
│   ├── api.ts                         # Complete typed API client (Auth, MinIO, Jobs, OCC, Shares)
│   ├── errors.ts                      # Centralized standardized error parsing & code mapping
│   └── utils.ts                       # Helpers, formatters (bytes, duration, dates, cn)
└── types/
    └── index.ts                       # Complete TypeScript definitions
```

> **Dual Auth Routes Note**: The Go backend email service generates verification and reset links pointing to `/auth/verify?token=...` and `/auth/reset?token=...`. FFgif maintains both these aliases under `src/app/auth/*` as well as the standard routes (`/verify`, `/reset-password`) to ensure full backwards compatibility with all email links.

---

## 🔌 API Endpoints Reference

The frontend interacts with the following backend REST routes:

### Authentication
- `POST /v1/auth/signup` - Register a new account
- `GET /v1/auth/verify?token=...` - Verify account email
- `POST /v1/auth/verify/resend` - Resend verification email (202 Accepted)
- `POST /v1/auth/login` - Sign in and retrieve JWT Bearer token
- `POST /v1/auth/forgot-password` - Request password reset email (202 Accepted)
- `GET /v1/auth/reset?token=...` - Validate reset token
- `POST /v1/auth/reset` - Set new password
- `POST /v1/auth/logout` - Invalidate token (Redis blocklist)

### User Profile & Quotas
- `GET /v1/users/me/profile` - Fetch profile metadata with ETag (`id`, `username`, `fullname`, `avatar_url`, `verified`, `created_at`, `updated_at`, `role`)
- `PATCH /v1/users/me/profile` - Update profile with `If-Match: <updated_at>` (username, fullname, avatar_url)
- `GET /v1/users/me/quota` - Fetch storage bytes & GIF count limits (`used_bytes`, `total_bytes`, `gif_count`, `gif_limit`)
- `PATCH /v1/users/me/change-password` - Change account password (`current_password`, `password`, `confirm_password`)
- `DELETE /v1/users/me` - Delete account

### Video Ingestion & MinIO Storage
- `POST /v1/uploads` - Generate presigned `PUT` upload URL (`{ key, upload_url, expires_in }`)
- `PUT <upload_url>` - Direct binary upload to MinIO object storage
- `GET /v1/uploads/{key}/status` - Poll video preprocessing status
- `GET /v1/uploads/{key}/stream` - Get streaming video playback URL (`{ url, expires_in }`)
- `GET /v1/uploads/last` - Get metadata of last uploaded video

### GIF Conversion Engine & Jobs
- `POST /v1/jobs` - Submit conversion parameters (`upload_key`, `start_time`, `end_time`, `fps`, `width`, `loop`) -> 202 Accepted
- `GET /v1/jobs/{jobId}/status` - Poll conversion status (`queued` | `converting` | `completed` | `failed`)

### Library & Sharing
- `GET /v1/gifs/me?page=1&limit=20` - Fetch user GIFs with pagination support
- `GET /v1/gifs/me/recents` - Fetch recent conversions
- `GET /v1/gifs/me/{key}` - Get single GIF metadata with ETag
- `GET /v1/gifs/me/{key}/thumbnail` - Get presigned thumbnail image URL
- `GET /v1/gifs/me/{key}/download` - Get presigned direct download URL
- `PATCH /v1/gifs/me/{key}` - Partial update with `If-Match: <updated_at>` (`name`, `is_public`)
- `DELETE /v1/gifs/me/{key}` - Delete GIF
- `POST /v1/gifs/me/recents/{key}/save` - Unconditionally save temporary conversion into permanent library
- `POST /v1/gifs/me/{key}/shares` - Share GIF with another user (`email`, `expire_at`)
- `GET /v1/gifs/me/shares` - List active shared GIF records
- `DELETE /v1/gifs/me/{key}/shares/{userId}` - Revoke share access (owner only)

### Token-Based Expiring Link Sharing
- `POST /v1/s` - Generate token share link (`{ gif_key, email, expire_at }` ➔ `201 Created` with `{ token }`)
- `GET /v1/s/{token}` - Retrieve shared GIF playback & metadata via public token without authentication (`{ gif_key, name, url, thumbnail_url, expires_at, created_at }`)

### Social & Friends
- `GET /v1/friends` - List accepted friends
- `GET /v1/friends/requests` - List pending incoming and outgoing friend requests
- `POST /v1/friends/requests` - Send friend request by UUID (`{ addressee_id }`)
- `PATCH /v1/friends/requests/{id}` - Accept or reject friend request (`{ action: "accept" | "reject" }`)
- `DELETE /v1/friends/{id}` - Unfriend user

---

## 📄 License

This project is proprietary and maintained by the FFgif Team.
