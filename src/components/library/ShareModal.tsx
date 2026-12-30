"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import {
  Users,
  Mail,
  Link as LinkIcon,
  Calendar,
  Clock,
  Share2,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Plus,
  Search,
  UserPlus,
  Loader2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { FriendUser } from "@/types";
import { getApiErrorMessage } from "@/lib/errors";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  gifKey: string;
  gifName?: string;
  onShared?: () => void;
}

type ShareTab = "friends" | "email" | "link";

export function ShareModal({
  isOpen,
  onClose,
  gifKey,
  gifName,
  onShared,
}: ShareModalProps) {
  const [activeTab, setActiveTab] = useState<ShareTab>("friends");
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [isLoadingFriends, setIsLoadingFriends] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<FriendUser | null>(null);
  const [friendSearch, setFriendSearch] = useState("");

  const [email, setEmail] = useState("");
  const [expiryPreset, setExpiryPreset] = useState<"1h" | "24h" | "7d" | "30d" | "custom">("24h");
  const [customDate, setCustomDate] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Success state
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [sharedTargetText, setSharedTargetText] = useState<string>("");
  const [isCopied, setIsCopied] = useState(false);

  const { success: toastSuccess, error: toastError } = useToast();

  const presets = [
    { id: "1h", label: "1 Hour", durationMs: 60 * 60 * 1000 },
    { id: "24h", label: "24 Hours", durationMs: 24 * 60 * 60 * 1000 },
    { id: "7d", label: "7 Days", durationMs: 7 * 24 * 60 * 60 * 1000 },
    { id: "30d", label: "30 Days", durationMs: 30 * 24 * 60 * 60 * 1000 },
    { id: "custom", label: "Custom Date", durationMs: 0 },
  ];

  // Fetch friends list when modal opens
  useEffect(() => {
    if (isOpen) {
      setIsLoadingFriends(true);
      api
        .listFriends()
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setFriends(list);
          if (list.length === 0) {
            setActiveTab("email");
          } else {
            setActiveTab("friends");
          }
        })
        .catch(() => {
          setFriends([]);
          setActiveTab("email");
        })
        .finally(() => {
          setIsLoadingFriends(false);
        });
    }
  }, [isOpen]);

  const calculateExpiryIso = (): string => {
    if (expiryPreset === "custom" && customDate) {
      return new Date(customDate).toISOString();
    }
    const preset = presets.find((p) => p.id === expiryPreset);
    const ms = preset?.durationMs || 24 * 60 * 60 * 1000;
    return new Date(Date.now() + ms).toISOString();
  };

  const handleReset = () => {
    setEmail("");
    setSelectedFriend(null);
    setFriendSearch("");
    setCreatedToken(null);
    setSharedTargetText("");
    setIsCopied(false);
  };

  const handleModalClose = () => {
    handleReset();
    onClose();
  };

  // /s?token= rather than /v1/s/{token}: on the deployed server /v1/s/{token} is
  // the share API (JSON), while /s is the frontend page.
  const sharePath = createdToken ? `/s?token=${encodeURIComponent(createdToken)}` : "";
  const shareUrl =
    typeof window !== "undefined" && sharePath ? `${window.location.origin}${sharePath}` : sharePath;

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setIsCopied(true);
      toastSuccess("Link Copied!", "Share link copied to clipboard.");
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      toastError("Copy Failed", "Could not copy link to clipboard.");
    }
  };

  // 1. Share with selected Friend
  const handleShareWithFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFriend) {
      toastError("Select a Friend", "Please choose a friend from your list to share with.");
      return;
    }

    setIsLoading(true);
    try {
      const expire_at = calculateExpiryIso();
      const identifier = selectedFriend.username || selectedFriend.user_id;

      // Call shareWithAccount
      await api.shareWithAccount(gifKey, identifier, expire_at);

      setSharedTargetText(`@${selectedFriend.username} (${selectedFriend.fullname || "Friend"})`);
      toastSuccess(
        "Shared with Friend!",
        `Access granted to ${selectedFriend.fullname || selectedFriend.username}.`
      );
      onShared?.();
    } catch (err: any) {
      toastError("Share Failed", getApiErrorMessage(err, "Could not share GIF with this friend."));
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Share with Email / Account
  const handleShareWithEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      toastError("Invalid Email", "Please enter a valid recipient email address.");
      return;
    }

    setIsLoading(true);
    try {
      const expire_at = calculateExpiryIso();
      await api.shareWithAccount(gifKey, trimmedEmail, expire_at);

      setSharedTargetText(trimmedEmail);
      toastSuccess("Access Granted!", `Shared with ${trimmedEmail}.`);
      onShared?.();
    } catch (err: any) {
      toastError("Share Failed", getApiErrorMessage(err, "Could not share GIF with this email."));
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Generate Public Link Token (shown at /s?token={token})
  const handleGeneratePublicToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim() || "recipient@ffgif.local";

    setIsLoading(true);
    try {
      const expire_at = calculateExpiryIso();
      const res = await api.createPublicShareToken({
        gif_key: gifKey,
        email: trimmedEmail,
        expire_at,
      });

      setCreatedToken(res.token);
      setSharedTargetText(trimmedEmail);
      toastSuccess("Share Link Created!", "Public tokenized share link generated.");
      onShared?.();
    } catch (err: any) {
      toastError("Token Generation Failed", getApiErrorMessage(err, "Could not generate share token."));
    } finally {
      setIsLoading(false);
    }
  };

  const filteredFriends = useMemo(() => {
    if (!friendSearch.trim()) return friends;
    const q = friendSearch.toLowerCase();
    return friends.filter(
      (f) =>
        f.username.toLowerCase().includes(q) ||
        f.fullname.toLowerCase().includes(q) ||
        f.user_id.toLowerCase().includes(q)
    );
  }, [friends, friendSearch]);

  const isSuccessScreen = Boolean(createdToken || (sharedTargetText && !createdToken));

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={isSuccessScreen ? "Access Granted" : "Share GIF"}
      description={
        isSuccessScreen
          ? `Access configured for "${gifName || gifKey}"`
          : `Grant expiring access to "${gifName || gifKey}"`
      }
      maxWidth="md"
    >
      {isSuccessScreen ? (
        /* Success Screen */
        <div className="space-y-4 pt-2 animate-in fade-in zoom-in-95 duration-200">
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-emerald-300">
                Shared Successfully
              </p>
              <p className="text-slate-300">
                Access granted to <span className="font-semibold text-white">{sharedTargetText}</span>.
              </p>
            </div>
          </div>

          {createdToken && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Shareable Token Link
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-3 py-2.5 rounded-xl bg-surface-50 border border-white/10 text-xs font-mono text-indigo-300 truncate select-all">
                  {shareUrl}
                </div>
                <Button
                  type="button"
                  variant={isCopied ? "glass" : "primary"}
                  onClick={handleCopyLink}
                  size="md"
                  leftIcon={
                    isCopied ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )
                  }
                >
                  {isCopied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-surface-50 border border-white/5 flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              You can manage, track remaining time, or revoke access at any time in the{" "}
              <Link href="/shared" className="text-indigo-400 underline" onClick={handleModalClose}>
                Shared Hub
              </Link>.
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Share with Another
            </Button>

            <div className="flex items-center gap-2">
              {createdToken && (
                <a href={shareUrl} target="_blank" rel="noopener noreferrer">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                  >
                    Open Link
                  </Button>
                </a>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleModalClose}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {/* Top Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-surface-50 border border-white/5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("friends")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-semibold transition-all ${
                activeTab === "friends"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Friends</span>
              {friends.length > 0 && (
                <span className="px-1 py-0.1 text-[9px] rounded-full bg-white/20 font-mono">
                  {friends.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("email")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-semibold transition-all ${
                activeTab === "email"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>By Email</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("link")}
              className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-semibold transition-all ${
                activeTab === "link"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Public Link</span>
            </button>
          </div>

          {/* TAB 1: Share with Friends */}
          {activeTab === "friends" && (
            <form onSubmit={handleShareWithFriend} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Select a Friend</span>
                  <Link
                    href="/friends"
                    onClick={handleModalClose}
                    className="text-indigo-400 hover:text-indigo-300 text-[11px] flex items-center gap-1"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Manage Friends</span>
                  </Link>
                </label>

                {friends.length > 3 && (
                  <Input
                    placeholder="Search your friends..."
                    value={friendSearch}
                    onChange={(e) => setFriendSearch(e.target.value)}
                    leftIcon={<Search className="w-3.5 h-3.5" />}
                  />
                )}

                {isLoadingFriends ? (
                  <div className="p-6 rounded-2xl bg-surface-50 border border-white/5 flex items-center justify-center gap-2 text-slate-400 text-xs">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    <span>Loading friends list...</span>
                  </div>
                ) : filteredFriends.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-surface-50 border border-white/5 text-center space-y-2">
                    <p className="text-xs text-slate-400">
                      {friendSearch ? "No friends matching search." : "You have no connected friends yet."}
                    </p>
                    <Link href="/friends" onClick={handleModalClose}>
                      <Button variant="secondary" size="sm" leftIcon={<UserPlus className="w-3.5 h-3.5" />}>
                        Add Friends
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {filteredFriends.map((f) => {
                      const isSelected = selectedFriend?.user_id === f.user_id;
                      return (
                        <div
                          key={f.user_id}
                          onClick={() => setSelectedFriend(f)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                            isSelected
                              ? "bg-indigo-600/20 border-indigo-500 text-white shadow-sm"
                              : "bg-surface-50 border-white/5 hover:bg-white/5 text-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white uppercase shrink-0">
                              {f.fullname ? f.fullname.charAt(0) : f.username.charAt(0)}
                            </div>
                            <div className="min-w-0 text-left">
                              <p className="text-xs font-bold truncate">
                                {f.fullname || f.username}
                              </p>
                              <p className="text-[10px] text-indigo-300 font-mono truncate">
                                @{f.username}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isSelected ? (
                              <span className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            ) : (
                              <span className="w-5 h-5 rounded-full border border-white/20" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Expiration Presets */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Access Expiration
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setExpiryPreset(p.id as any)}
                      className={`py-2 px-1 text-xs font-semibold rounded-xl border transition-all ${
                        expiryPreset === p.id
                          ? "bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/20"
                          : "bg-surface-50 text-slate-400 border-white/5 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {expiryPreset === "custom" && (
                <div className="animate-in fade-in duration-200">
                  <Input
                    label="Select Expiration Date & Time"
                    type="datetime-local"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    leftIcon={<Calendar className="w-4 h-4" />}
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
                <Button type="button" variant="secondary" onClick={handleModalClose} disabled={isLoading}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isLoading}
                  disabled={!selectedFriend}
                  leftIcon={<Share2 className="w-4 h-4" />}
                >
                  Share with Friend
                </Button>
              </div>
            </form>
          )}

          {/* TAB 2: Share by Email / Direct Account */}
          {activeTab === "email" && (
            <form onSubmit={handleShareWithEmail} className="space-y-4">
              <Input
                label="Recipient User Email"
                type="email"
                placeholder="colleague@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
                required
              />

              {/* Expiration Presets */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Access Expiration
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setExpiryPreset(p.id as any)}
                      className={`py-2 px-1 text-xs font-semibold rounded-xl border transition-all ${
                        expiryPreset === p.id
                          ? "bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/20"
                          : "bg-surface-50 text-slate-400 border-white/5 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {expiryPreset === "custom" && (
                <div className="animate-in fade-in duration-200">
                  <Input
                    label="Select Expiration Date & Time"
                    type="datetime-local"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    leftIcon={<Calendar className="w-4 h-4" />}
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
                <Button type="button" variant="secondary" onClick={handleModalClose} disabled={isLoading}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isLoading} leftIcon={<Share2 className="w-4 h-4" />}>
                  Grant Direct Access
                </Button>
              </div>
            </form>
          )}

          {/* TAB 3: Public Link Token */}
          {activeTab === "link" && (
            <form onSubmit={handleGeneratePublicToken} className="space-y-4">
              <Input
                label="Notification Email (Optional)"
                type="email"
                placeholder="recipient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" />}
                helperText="Optional email to receive a notification with the link."
              />

              {/* Expiration Presets */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Access Expiration
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setExpiryPreset(p.id as any)}
                      className={`py-2 px-1 text-xs font-semibold rounded-xl border transition-all ${
                        expiryPreset === p.id
                          ? "bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/20"
                          : "bg-surface-50 text-slate-400 border-white/5 hover:text-white"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {expiryPreset === "custom" && (
                <div className="animate-in fade-in duration-200">
                  <Input
                    label="Select Expiration Date & Time"
                    type="datetime-local"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    leftIcon={<Calendar className="w-4 h-4" />}
                    required
                  />
                </div>
              )}

              <div className="p-3 rounded-xl bg-surface-50 border border-white/5 flex items-start gap-2.5 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  Creates a secure, expiring token link (<code className="text-cyan-300">/s?token=&#123;token&#125;</code>) that anyone with the link can view and download.
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
                <Button type="button" variant="secondary" onClick={handleModalClose} disabled={isLoading}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={isLoading} leftIcon={<LinkIcon className="w-4 h-4" />}>
                  Create Token Link
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  );
}
