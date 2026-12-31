"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { UserProfileClient } from "@/components/user/UserProfileClient";

// Profiles live at /user?id={userId}. A query parameter, not a path segment,
// keeps the static export host-agnostic: no rewrite rules are needed.
function UserProfileContent() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("id") || searchParams.get("userId") || "";
  return <UserProfileClient key={userId} userId={userId} />;
}

export default function UserProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
        </div>
      }
    >
      <UserProfileContent />
    </Suspense>
  );
}
