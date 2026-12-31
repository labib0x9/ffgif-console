# FFgif Frontend — Complete JavaScript, TypeScript, React & Architecture Guide

A comprehensive, zero-prior-knowledge guide designed for you to learn JavaScript (ES6+), TypeScript, React, and Next.js directly from this codebase. With this guide, you will be able to understand, debug, modify, and extend any part of the project independently.

---

## Table of Contents
1. [Core JavaScript & TypeScript Language Fundamentals](#1-core-javascript--typescript-fundamentals)
2. [React Fundamentals in this Codebase](#2-react-fundamentals)
3. [Forms, Inputs & Event Handling](#3-forms-inputs--event-handling)
4. [State Management & Array Immutability](#4-state-management--array-immutability)
5. [Next.js 15 App Router & Project Architecture](#5-nextjs-15-architecture)
6. [Deep Dive into Key Files & Data Flows](#6-deep-dive-into-key-files)
7. [Styling & UI System (Tailwind CSS)](#7-styling--ui-system)
8. [Practical Recipes ("How to Change X")](#8-practical-recipes)
9. [Debugging in Browser DevTools](#9-debugging-in-browser-devtools)
10. [CLI Commands & Verification](#10-cli-commands--verification)

---

## 1. Core JavaScript & TypeScript Fundamentals

### 1.1 Variables: `const` vs `let`
- **`const`**: For values that will never be reassigned. (Use this for 95% of your code).
  ```ts
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "";
  const maxDuration = 10;
  ```
- **`let`**: For variables whose value changes over time.
  ```ts
  let isMounted = true;
  let createdUrl: string | null = null;
  ```
- *Never use `var`* (it has outdated, confusing scoping rules).

### 1.2 Primitive Types vs Complex Types
JavaScript has basic data types:
- **`string`**: Text (e.g. `"hello"`, `'my-id'`)
- **`number`**: Integers and floats (e.g. `42`, `3.14`)
- **`boolean`**: `true` or `false`
- **`null`**: Explicitly empty value (`null`)
- **`undefined`**: A variable that was declared but not given a value

### 1.3 TypeScript Types & Interfaces (`src/types/api.ts`)
In plain JavaScript, bugs happen when you pass the wrong data. TypeScript prevents this by letting you define strict shapes called **`interface`**:

```ts
export interface GifItem {
  key: string;              // Required string
  name?: string;            // Optional string (? means optional)
  url: string;              // Required string
  thumbnail_url?: string;   // Optional string
  download?: number;        // Optional number
  is_public: boolean;       // Must be true or false
  created_at: string;       // Date string like "2026-09-15T12:00:00Z"
}
```
If you accidentally write `gif.non_existing_field`, TypeScript will highlight it in red and `npx tsc --noEmit` will catch the error before you ever deploy!

### 1.4 Arrow Functions (`() => {}`) & `async` / `await`
Functions in modern JavaScript are written using the arrow `=>` syntax:

```ts
// 1. Synchronous function
const formatSeconds = (sec: number): string => {
  return sec.toFixed(2) + "s";
};

// 2. Asynchronous function (handles network requests / promises)
const handleFetchData = async () => {
  try {
    // 'await' pauses this line until the server responds:
    const data = await api.getMyGifs();
    console.log("Fetched GIFs:", data);
  } catch (err) {
    // Catches network errors, 401s, 500s
    console.error("Failed to fetch:", err);
  }
};
```

### 1.5 Template Literals (`` ` ``) & The `undefined` String Gotcha
Backticks (`` ` ``) let you embed expressions inside strings using `${expression}`:
```ts
const key = "67ec0006-9c10-45f6";
const endpoint = `/v1/gifs/me/${key}`; // Result: "/v1/gifs/me/67ec0006-9c10-45f6"
```

> **⚠️ CRITICAL GOTCHA WITH `undefined`:**
> In JavaScript, if a variable is `undefined`, `${variable}` gets converted to the literal string `"undefined"`!
> ```ts
> let base = process.env.NEXT_PUBLIC_API_BASE_URL; // If not set, this is undefined
> const badUrl = `${base}/v1/gifs/me/${key}`;
> // Result: "undefined/v1/gifs/me/67ec0006..."  <-- BROKEN!
>
> // The Fix: Provide an empty string fallback with || ""
> const safeBase = process.env.NEXT_PUBLIC_API_BASE_URL || "";
> const goodUrl = `${safeBase}/v1/gifs/me/${key}`;
> // Result: "/v1/gifs/me/67ec0006..."          <-- CORRECT!
> ```

### 1.6 Destructuring & Object Spreading (`...`)
- **Destructuring**: Pulling properties out of objects cleanly:
  ```ts
  const { success: toastSuccess, error: toastError } = useToast();
  ```
- **Spreading (`...`)**: Creating a copy of an object with one or more modified properties:
  ```ts
  // Creates a new object with all properties of currentGif, but flips is_public:
  const updated = { ...currentGif, is_public: !currentGif.is_public };
  ```

### 1.7 Logical Operators (`||`, `&&`, `??`, `?.`)
- **`||` (Logical OR / Fallback)**: Returns the right side if the left side is falsy (`""`, `0`, `null`, `undefined`, `false`).
  ```ts
  const title = gif.name || "Untitled GIF";
  ```
- **`&&` (Short-circuit AND)**: Evaluates the right side only if the left side is true:
  ```tsx
  {isLoading && <Loader2 className="animate-spin" />}
  ```
- **`?.` (Optional Chaining)**: Safely reads a nested property without crashing if the parent is `null` or `undefined`:
  ```ts
  const username = user?.profile?.username; // Won't crash if user or profile is null
  ```
- **`??` (Nullish Coalescing)**: Like `||`, but only falls back if the left side is strictly `null` or `undefined` (leaves `0` and `""` intact).

---

## 2. React Fundamentals

### 2.1 What is TSX / JSX?
TSX allows you to write HTML elements inside JavaScript files.
- Attributes are `camelCase`: `className` (not `class`), `onClick` (not `onclick`), `autoFocus` (not `autofocus`).
- JavaScript code inside TSX is wrapped in curly brackets `{}`:
  ```tsx
  <button onClick={handleReset} className="text-white">
    {isSaving ? "Saving..." : "Save to Library"}
  </button>
  ```

### 2.2 `useState`: Component State
State stores variables that React watches. When state changes via its setter, React automatically re-renders the UI:
```tsx
const [email, setEmail] = useState("");
const [isLoading, setIsLoading] = useState(false);
const [currentGif, setCurrentGif] = useState<GifItem>(initialGif);

// How to update state:
setEmail("alice@example.com");
setIsLoading(true);
```

### 2.3 `useEffect`: Lifecycle & Data Fetching
`useEffect` executes code when a component mounts, unmounts, or when specific variables change:
```tsx
useEffect(() => {
  let isMounted = true;
  let blobUrl: string | null = null;

  // 1. Fetch data on mount / when currentGif.key changes
  api.getGifBlob(currentGif.key).then((blob) => {
    if (isMounted) {
      blobUrl = URL.createObjectURL(blob);
      setGifBlobUrl(blobUrl);
    }
  });

  // 2. Cleanup function: Runs when the component leaves the screen or key changes
  return () => {
    isMounted = false;
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl); // Free up browser memory
    }
  };
}, [currentGif.key]); // Dependency array: Re-runs if currentGif.key changes
```

### 2.4 React Context (`useAuth`, `useToast`)
Context allows deep components to access global data without passing props through every single child:
- **`const { user, token, logout } = useAuth();`**: Current logged-in user and session.
- **`const { success, error } = useToast();`**: Triggers animated toast notifications.

---

## 3. Forms, Inputs & Event Handling

### 3.1 Handling Form Submissions
In web browsers, submitting a form reloads the page by default. In React single-page apps, you prevent this using `e.preventDefault()`:
```tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault(); // Prevents page reload!
  if (!email) return;

  try {
    await api.login({ email, password });
    success("Logged In", "Welcome back!");
  } catch (err: any) {
    error("Login Failed", err.message);
  }
};

return (
  <form onSubmit={handleSubmit}>
    <input value={email} onChange={(e) => setEmail(e.target.value)} />
    <button type="submit">Sign In</button>
  </form>
);
```

### 3.2 Stopping Event Propagation (`e.stopPropagation()`)
If you have a clickable button inside a clickable card, clicking the button will also trigger the card's click handler unless you call `e.stopPropagation()`:
```tsx
const handleCopy = (e: React.MouseEvent) => {
  e.stopPropagation(); // Stops the parent card from opening the modal!
  navigator.clipboard.writeText(gifUrl);
};
```

---

## 4. State Management & Array Immutability

In React, **never mutate state directly** (e.g. `gifs.push(newGif)` or `gifs.pop()` is forbidden). Always create a new copy.

### 4.1 Adding an Item to a List
```ts
// Prepend to top of list:
setGifs((prevList) => [newGif, ...prevList]);
```

### 4.2 Removing an Item from a List (`.filter()`)
```ts
// Remove deleted item by key:
setGifs((prevList) => prevList.filter((item) => item.key !== deletedKey));
```

### 4.3 Updating an Item in a List (`.map()`)
```ts
// Update visibility on a specific item:
setGifs((prevList) =>
  prevList.map((item) =>
    item.key === targetKey ? { ...item, is_public: newIsPublic } : item
  )
);
```

---

## 5. Next.js 15 Architecture

```
src/
├── app/                        # Next.js App Router (each folder is a URL route)
│   ├── (auth)/                 # Route Group: Auth pages (URL path does not include '(auth)')
│   │   ├── login/page.tsx      # -> http://localhost:3000/login
│   │   ├── signup/page.tsx     # -> http://localhost:3000/signup
│   │   └── forgot-password/    # -> http://localhost:3000/forgot-password
│   ├── (dashboard)/            # Route Group: Dashboard pages
│   │   ├── library/page.tsx    # -> http://localhost:3000/library
│   │   ├── studio/page.tsx     # -> http://localhost:3000/studio
│   │   ├── friends/page.tsx    # -> http://localhost:3000/friends
│   │   └── settings/page.tsx   # -> http://localhost:3000/settings
│   ├── s/page.tsx              # -> http://localhost:3000/s?token=xyz123
│   ├── (dashboard)/user/page.tsx # -> http://localhost:3000/user?id=usr_abc
│   ├── layout.tsx              # Root HTML layout (wraps all pages with Providers)
│   └── globals.css             # Tailwind base styles and CSS variables
├── components/                 # Reusable UI widgets
│   ├── studio/                 # Studio video trimmer, conversion polling modal, viewer
│   ├── library/                # GIF grid cards, detail modal, share modal
│   ├── ui/                     # Primitives: Button, Input, Modal, Badge, Dropdown
│   └── layout/                 # Sidebar, Navigation bar
├── context/                    # React Contexts (AuthContext, ToastContext)
├── lib/                        # Helpers and utilities
│   ├── api.ts                  # Backend HTTP client (handles all fetch requests)
│   ├── errors.ts               # Error message parser
│   └── utils.ts                # Formatting helpers (formatDate, formatBytes, resolveMediaUrl)
└── types/                      # TypeScript type definitions (api.ts, index.ts)
```

- **`"use client"` directive**: In Next.js App Router, components default to running on the server. Any component that uses hooks (`useState`, `useEffect`) or browser APIs (`window`, `localStorage`) **must** have `"use client";` as line 1.

---

## 6. Deep Dive into Key Files

### 6.1 `src/lib/api.ts` (The Backend Bridge)
`api.ts` is the central singleton that manages all HTTP requests to your Go backend.
- Automatically captures the JWT token and attaches `Authorization: Bearer <token>`.
- Automatically attaches unique `X-Request-Id` headers.
- Handles Optimistic Concurrency Control (OCC) using `If-Match` ETags.

**Key Methods:**
| Method | Endpoint | Description |
|---|---|---|
| `api.login(data)` | `POST /v1/auth/login` | Authenticates user & stores JWT |
| `api.getMyGifs()` | `GET /v1/gifs/me` | Returns paginated list of user GIFs |
| `api.getGifBlob(key)` | `GET /v1/gifs/me/{key}` | Fetches raw authenticated GIF binary (`Blob`) |
| `api.getGifThumbnailUrl(key)` | `GET /v1/gifs/me/{key}/thumbnail` | Returns MinIO presigned thumbnail URL |
| `api.getGifDownloadUrl(key)` | `GET /v1/gifs/me/{key}/download` | Returns MinIO presigned download URL |
| `api.createConversionJob(params)` | `POST /v1/jobs` | Queues video slice conversion (returns 202 Accepted) |
| `api.pollConversion(jobId)` | `GET /v1/jobs/{id}/status` | Polls conversion progress until done |
| `api.updateGif(key, updates, etag)` | `PATCH /v1/gifs/me/{key}` | Updates GIF name or public/private status |

### 6.2 `src/components/studio/GifResultViewer.tsx`
Renders the converted GIF immediately after conversion completes in Studio:
1. Calls `api.getGifBlob(currentGif.key)` with authentication header to load binary GIF into an Object URL.
2. Calls `api.getGifThumbnailUrl(currentGif.key)` to fetch the presigned MinIO thumbnail.
3. Renders a mode toggle between `GIF` animation and `Thumb` static preview.
4. Provides Download, Copy Direct Link, Privacy Toggle, and Save to Library actions.

### 6.3 `src/components/library/GifCard.tsx`
Renders a single GIF item in the `/library` grid:
- Loads MinIO thumbnail via `api.getGifThumbnailUrl(gif.key)`.
- Shows public/private badge, download count, and date.
- Clicking on the card opens `GifDetailModal`.

---

## 7. Styling & UI System (Tailwind CSS)

This project uses Tailwind CSS utility classes directly inside `className="..."`:

- **Layout & Flexbox**:
  - `flex items-center justify-between`: Horizontal flex row with centered alignment and spaced children.
  - `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4`: Responsive grid (1 column on mobile, 2 on tablet, 3 on desktop).
- **Colors & Dark Mode Theme**:
  - `bg-background`: Main deep dark canvas (`#0b0d13`).
  - `bg-surface-100` / `bg-surface-200`: Card backgrounds.
  - `text-white`, `text-slate-400`: Text hierarchy.
  - `border border-white/10`: Subtle 10% translucent white borders.
- **Glassmorphism**:
  - `backdrop-blur-xl bg-surface-100/90`: Frosted glass effect.
- **Buttons (`src/components/ui/Button.tsx`)**:
  - Variants: `variant="primary"` (indigo gradient), `variant="secondary"`, `variant="outline"`, `variant="danger"`, `variant="ghost"`.

---

## 8. Practical Recipes ("How to Change X")

### Recipe 1: How to Add a New API Endpoint
1. **Define the Response Type** in `src/types/api.ts`:
   ```ts
   export interface UserStatsResponse {
     total_views: number;
     storage_used_bytes: number;
   }
   ```
2. **Add the Method** in `src/lib/api.ts`:
   ```ts
   async getUserStats(): Promise<UserStatsResponse> {
     const res = await this.request<UserStatsResponse>("/user/stats");
     return res.data;
   }
   ```
3. **Use it in a component**:
   ```ts
   const stats = await api.getUserStats();
   ```

### Recipe 2: How to Add a New Page
1. Create a file at `src/app/(dashboard)/stats/page.tsx`:
   ```tsx
   "use client";

   import React, { useEffect, useState } from "react";
   import { api } from "@/lib/api";

   export default function StatsPage() {
     const [stats, setStats] = useState<any>(null);

     useEffect(() => {
       api.getUserStats().then(setStats);
     }, []);

     return (
       <div className="p-6 space-y-4">
         <h1 className="text-2xl font-bold text-white">Your Stats</h1>
         {stats && <p className="text-slate-300">Total Views: {stats.total_views}</p>}
       </div>
     );
   }
   ```
2. Open `http://localhost:3000/stats` in your browser!

### Recipe 3: How to Trigger a Toast Notification
```tsx
import { useToast } from "@/context/ToastContext";

export function MyButton() {
  const { success, error } = useToast();

  const handleClick = () => {
    success("Saved!", "Your settings were updated.");
    // Or for errors:
    // error("Failed", "Could not reach server.");
  };

  return <button onClick={handleClick}>Save</button>;
}
```

---

## 9. Debugging in Browser DevTools

When something doesn't work as expected, open Developer Tools (**`F12`** or **`Cmd + Option + I`** on Mac):

1. **Console Tab**:
   - Look for red errors. React will tell you the exact file and line number of any crash.
   - Use `console.log("My variable:", myVar)` in your code to inspect variables at runtime.
2. **Network Tab**:
   - Filter by `Fetch/XHR`.
   - Click any request (e.g. `POST /v1/auth/login` or `GET /v1/gifs/me`).
   - Inspect **Headers** (check if `Authorization: Bearer ...` is sent).
   - Inspect **Payload** (the JSON data your frontend sent).
   - Inspect **Response** (the exact JSON or error returned by the Go backend).

---

## 10. CLI Commands & Verification Workflow

Whenever you edit files, run these commands in the terminal to guarantee everything is clean and working:

```bash
# 1. Fast Linting (checks syntax and code quality in ~30ms):
npx oxlint

# 2. TypeScript Validation (checks all types, props, and imports):
npx tsc --noEmit

# 3. Start Local Development Server:
npm run dev

# 4. Compile Production Static Export (output: "export"):
npm run build
```
