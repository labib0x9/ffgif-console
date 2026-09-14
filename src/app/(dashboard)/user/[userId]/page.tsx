import React from "react";
import { UserProfileClient } from "@/components/user/UserProfileClient";

export function generateStaticParams() {
  return [{ userId: "preview" }];
}

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const resolvedParams = await params;
  return <UserProfileClient initialUserId={resolvedParams?.userId} />;
}
