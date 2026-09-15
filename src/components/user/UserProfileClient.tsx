"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  User,
  Film,
  UserPlus,
  ShieldCheck,
  ArrowLeft,
  Download,
  Copy,
  Check,
  Globe,
  Loader2,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GifDetailModal } from "@/components/library/GifDetailModal";
import { UserProfile, GifItem } from "@/types";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatDate, resolveMediaUrl } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/errors";

export function UserProfileClient({ initialUserId }: { initialUserId?: string }) {
  const params = useParams();
  const rawParamUserId =
    typeof params?.userId === "string"
      ? params.userId
      : Array.isArray(params?.userId)
      ? params.userId[0]
      : initialUserId;

  const [userId, setUserId] = useState<string>(() => {
    if (rawParamUserId && rawParamUserId !== "preview") return rawParamUserId;
    if (typeof window !== "undefined") {
      const match = window.location.pathname.match(/\/user\/([^/?#]+)/);
      if (match && match[1] && match[1] !== "preview") {
        return decodeURIComponent(match[1]);
      }
      const searchParams = new URLSearchParams(window.location.search);
      const qId = searchParams.get("id") || searchParams.get("userId");
      if (qId) return qId;
    }
    return rawParamUserId || "";
  });

  useEffect(() => {
    if (rawParamUserId && rawParamUserId !== "preview") {
      setUserId(rawParamUserId);
    } else if (typeof window !== "undefined") {
      const match = window.location.pathname.match(/\/user\/([^/?#]+)/);
      if (match && match[1] && match[1] !== "preview") {
        setUserId(decodeURIComponent(match[1]));
      } else {
        const searchParams = new URLSearchParams(window.location.search);
        const qId = searchParams.get("id") || searchParams.get("userId");
        if (qId) setUserId(qId);
      }
    }
  }, [rawParamUserId]);

  const { user: currentUser } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [gifs, setGifs] = useState<GifItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSendingRequest, setIsSendingRequest] = useState(false);
  const [selectedGif, setSelectedGif] = useState<GifItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchUserData = useCallback(async () => {
    if (!userId || userId === "preview") {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [profileData, userGifs] = await Promise.all([
        api.getUserProfile(userId),
        api.getUserGifs(userId),
      ]);

      setProfile(profileData);
      setGifs(Array.isArray(userGifs) ? userGifs : []);
    } catch (err: any) {
      toastError("Failed to Load Profile", getApiErrorMessage(err, "Could not fetch user profile or public GIFs."));
    } finally {
      setIsLoading(false);
    }
  }, [userId, toastError]);

  useEffect(() => {
    fetchUserData();
  }, [fetchUserData]);

  const handleSendFriendRequest = async () => {
    if (!userId) return;
    setIsSendingRequest(true);
    try {
      await api.sendFriendRequest(userId);
      toastSuccess("Friend Request Sent!", `Invitation sent to ${profile?.fullname || profile?.username || userId}.`);
    } catch (err: any) {
      toastError("Request Failed", getApiErrorMessage(err, "Could not send friend request."));
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleCopyUrl = async (url: string, key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      toastSuccess("Link Copied!", "Direct GIF URL copied to clipboard.");
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toastError("Copy Failed", "Could not copy link.");
    }
  };

  const handleDownloadGif = async (gif: GifItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const downloadUrl = await api.getGifDownloadUrl(gif.key);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `${gif.name || gif.key}.gif`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toastSuccess("Download Started", "Downloading GIF animation.");
    } catch {
      toastError("Download Failed", "Could not generate download URL.");
    }
  };

  const isOwnProfile = currentUser && currentUser.username === profile?.username;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Back button */}
      <div>
        <Link href="/friends">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Back to Friends Hub
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="p-12 rounded-3xl bg-surface-100/90 border border-white/10 flex flex-col items-center justify-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
          <p className="text-xs text-slate-400">Loading user profile & showcase...</p>
        </div>
      ) : !profile ? (
        <div className="p-12 text-center rounded-3xl bg-surface-100/50 border border-white/10 space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-surface-50 border border-white/10 text-slate-500 flex items-center justify-center mx-auto">
            <User className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">User Profile</h3>
            <p className="text-xs text-slate-400">
              {userId === "preview"
                ? "Select a friend or creator to view their public profile and GIF showcase."
                : `The user with ID "${userId}" was not found or has no public profile.`}
            </p>
          </div>
          <Link href="/friends">
            <Button variant="secondary" size="sm">
              Return to Friends
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* User Profile Header Card */}
          <div className="p-6 sm:p-8 rounded-3xl bg-surface-100/90 border border-white/10 backdrop-blur-xl shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-xl sm:text-2xl font-extrabold text-white uppercase shadow-xl ring-4 ring-white/10 shrink-0">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.fullname || profile.username}
                    className="w-full h-full object-cover rounded-3xl"
                  />
                ) : profile.fullname ? (
                  profile.fullname.charAt(0)
                ) : (
                  profile.username.charAt(0)
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    {profile.fullname || profile.username}
                  </h1>
                  {profile.verified && (
                    <span className="p-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" title="Verified Creator">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                  )}
                </div>
                <p className="text-sm font-mono text-indigo-300 font-medium">@{profile.username}</p>
                <div className="flex items-center gap-3 pt-1 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{gifs.length} Public GIFs</span>
                  </div>
                  {profile.updated_at && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Active {formatDate(profile.updated_at)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            {!isOwnProfile && (
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleSendFriendRequest}
                  isLoading={isSendingRequest}
                  leftIcon={<UserPlus className="w-4 h-4" />}
                  className="w-full sm:w-auto shadow-lg shadow-indigo-600/30"
                >
                  Send Friend Request
                </Button>
              </div>
            )}
          </div>

          {/* Public GIFs Showcase */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-400" />
                <h2 className="text-base font-bold text-white tracking-tight">
                  Public GIF Showcase ({gifs.length})
                </h2>
              </div>
            </div>

            {gifs.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-surface-100/50 border border-white/10 space-y-3 max-w-md mx-auto my-6">
                <div className="w-14 h-14 rounded-2xl bg-surface-50 border border-white/10 text-slate-500 flex items-center justify-center mx-auto">
                  <Film className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-white">No Public GIFs Yet</h3>
                <p className="text-xs text-slate-400">
                  {profile.fullname || profile.username} hasn&apos;t published any GIFs publicly yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {gifs.map((gif) => (
                  <div
                    key={gif.key}
                    onClick={() => setSelectedGif(gif)}
                    className="group relative rounded-2xl bg-surface-100 border border-white/10 overflow-hidden hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  >
                    <div className="relative aspect-video w-full bg-black/80 flex items-center justify-center overflow-hidden">
                      {gif.thumbnail_url ? (
                        <img
                          src={resolveMediaUrl(gif.thumbnail_url)}
                          alt={gif.name || gif.key}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-200 text-slate-500 font-mono text-xs">
                          {gif.name || gif.key}
                        </div>
                      )}

                      {/* Hover action overlay */}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2">
                        <Button
                          size="sm"
                          variant="glass"
                          onClick={(e) => handleDownloadGif(gif, e)}
                          title="Download GIF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="glass"
                          onClick={(e) => {
                            const base = process.env.NEXT_PUBLIC_API_BASE_URL || "";
                            handleCopyUrl(`${base}/gifs/me/${gif.key}`, gif.key, e);
                          }}
                          title="Copy Direct Link"
                        >
                          {copiedKey === gif.key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div className="p-3 bg-surface-100 space-y-1">
                      <h4 className="text-xs font-bold text-white truncate">
                        {gif.name || gif.key}
                      </h4>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {formatDate(gif.created_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* GIF Detail Modal */}
          {selectedGif && (
            <GifDetailModal
              isOpen={!!selectedGif}
              onClose={() => setSelectedGif(null)}
              gif={selectedGif}
              onShare={() => {}}
              onDelete={() => {}}
              onToggleVisibility={() => {}}
            />
          )}
        </div>
      )}
    </div>
  );
}
