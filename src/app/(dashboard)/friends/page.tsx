"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  UserPlus,
  Clock,
  Search,
  Check,
  Copy,
  X,
  Trash2,
  Film,
  Sparkles,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FriendUser } from "@/types";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatDate } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/errors";

type FriendsTab = "friends" | "requests" | "add";

export default function FriendsPage() {
  const { user } = useAuth();
  const { success: toastSuccess, error: toastError } = useToast();

  const [activeTab, setActiveTab] = useState<FriendsTab>("friends");
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add Friend state
  const [receiverId, setReceiverId] = useState("");
  const [isSendingRequest, setIsSendingRequest] = useState(false);

  // Remove Friend modal state
  const [friendToRemove, setFriendToRemove] = useState<FriendUser | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  // Request action loading state
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);

  const fetchFriendsData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [friendsList, requestsList] = await Promise.all([
        api.listFriends(),
        api.listPendingFriendRequests(),
      ]);
      setFriends(Array.isArray(friendsList) ? friendsList : []);
      setPendingRequests(Array.isArray(requestsList) ? requestsList : []);
    } catch (err: any) {
      toastError("Failed to Load Friends", getApiErrorMessage(err, "Could not fetch friends list."));
    } finally {
      setIsLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchFriendsData();
  }, [fetchFriendsData]);

  const handleSendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = receiverId.trim();
    if (!trimmedId) {
      toastError("User ID Required", "Please enter the recipient user ID.");
      return;
    }

    if (user && (user.username === trimmedId || (user as any).id === trimmedId)) {
      toastError("Invalid Request", "You cannot send a friend request to yourself.");
      return;
    }

    setIsSendingRequest(true);
    try {
      await api.sendFriendRequest(trimmedId);
      toastSuccess("Request Sent!", `Friend request sent to user ${trimmedId}.`);
      setReceiverId("");
      fetchFriendsData();
    } catch (err: any) {
      toastError("Request Failed", getApiErrorMessage(err, "Could not send friend request."));
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleAcceptRequest = async (friendshipIdOrUserId: string) => {
    setProcessingRequestId(friendshipIdOrUserId);
    try {
      await api.acceptFriendRequest(friendshipIdOrUserId);
      toastSuccess("Friend Request Accepted!", "You are now connected.");
      fetchFriendsData();
    } catch (err: any) {
      toastError("Action Failed", getApiErrorMessage(err, "Could not accept friend request."));
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleRejectRequest = async (friendshipIdOrUserId: string) => {
    setProcessingRequestId(friendshipIdOrUserId);
    try {
      await api.rejectFriendRequest(friendshipIdOrUserId);
      toastSuccess("Request Declined", "Friend request was removed.");
      fetchFriendsData();
    } catch (err: any) {
      toastError("Action Failed", getApiErrorMessage(err, "Could not decline request."));
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleRemoveFriendConfirm = async () => {
    if (!friendToRemove) return;
    setIsRemoving(true);
    try {
      await api.removeFriend(friendToRemove.user_id);
      setFriends((prev) => prev.filter((f) => f.user_id !== friendToRemove.user_id));
      toastSuccess("Friend Removed", `${friendToRemove.fullname || friendToRemove.username} was removed from your friends.`);
      setFriendToRemove(null);
    } catch (err: any) {
      toastError("Removal Failed", getApiErrorMessage(err, "Could not remove friend."));
    } finally {
      setIsRemoving(false);
    }
  };

  const filteredFriends = useMemo(() => {
    return friends.filter((f) => {
      const q = searchQuery.toLowerCase();
      return (
        f.username.toLowerCase().includes(q) ||
        f.fullname.toLowerCase().includes(q) ||
        f.user_id.toLowerCase().includes(q)
      );
    });
  }, [friends, searchQuery]);

  const [isCopiedUserId, setIsCopiedUserId] = useState(false);
  const currentUserId = user?.id || "";

  const handleCopyUserId = async () => {
    if (!currentUserId) return;
    try {
      await navigator.clipboard.writeText(currentUserId);
      setIsCopiedUserId(true);
      toastSuccess("Copied!", "Your User ID was copied to clipboard.");
      setTimeout(() => setIsCopiedUserId(false), 2500);
    } catch {
      toastError("Copy Failed", "Could not copy User ID.");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-surface-100/90 border border-white/10 backdrop-blur-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/10">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              Friends & Connections
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                SOCIAL
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Connect with fellow creators, explore public GIF showcases, and collaborate.
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-surface-200/80 border border-white/10 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab("friends")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === "friends"
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/25"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>My Friends</span>
            {friends.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">
                {friends.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("requests")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === "requests"
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/25"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Requests</span>
            {pendingRequests.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold animate-pulse">
                {pendingRequests.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("add")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === "add"
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/25"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Friend</span>
          </button>
        </div>
      </div>

      {/* Tab 1: All Friends */}
      {activeTab === "friends" && (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="flex items-center justify-between gap-4">
            <div className="w-full sm:w-80">
              <Input
                placeholder="Search friends by name or username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveTab("add")}
              leftIcon={<UserPlus className="w-3.5 h-3.5" />}
            >
              Add New Friend
            </Button>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-3xl bg-surface-100 border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-surface-100/50 border border-white/10 space-y-4 max-w-md mx-auto my-8">
              <div className="w-16 h-16 rounded-2xl bg-surface-50 border border-white/10 text-indigo-400 flex items-center justify-center mx-auto shadow-xl">
                <Users className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">No Friends Connected</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {searchQuery
                    ? `No friends matching "${searchQuery}".`
                    : "Add your fellow creators by User ID to share GIFs and view showcases."}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveTab("add")}
                leftIcon={<UserPlus className="w-4 h-4" />}
              >
                Send Friend Request
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFriends.map((f) => (
                <div
                  key={f.user_id}
                  className="p-5 rounded-3xl bg-surface-100/90 border border-white/10 flex flex-col justify-between gap-4 hover:border-indigo-500/30 transition-all shadow-lg"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-500 to-cyan-500 p-0.5 shadow-md">
                        <div className="w-full h-full bg-surface-200 rounded-[14px] flex items-center justify-center font-bold text-white uppercase text-sm">
                          {f.fullname?.[0] || f.username?.[0] || "?"}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white tracking-tight truncate max-w-[150px]">
                          {f.fullname || f.username}
                        </h4>
                        <span className="text-xs text-indigo-300 font-mono">
                          @{f.username}
                        </span>
                      </div>
                    </div>

                    <Badge variant="success" size="sm">
                      Friend
                    </Badge>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/5 text-xs text-slate-400">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span>User ID:</span>
                      <span className="text-slate-300 truncate max-w-[140px]">{f.user_id}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span>Connected since:</span>
                      <span className="text-slate-300">{formatDate(f.created_at)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Link href={`/user/${f.user_id}`} className="flex-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        leftIcon={<Film className="w-3.5 h-3.5" />}
                      >
                        View Public GIFs
                      </Button>
                    </Link>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setFriendToRemove(f)}
                      className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                      title="Remove Friend"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Incoming Requests */}
      {activeTab === "requests" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-400" />
              Pending Incoming Requests ({pendingRequests.length})
            </h3>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-surface-100 border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : pendingRequests.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-surface-100/50 border border-white/10 space-y-3 max-w-md mx-auto my-8">
              <div className="w-14 h-14 rounded-2xl bg-surface-50 border border-white/10 text-slate-500 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-white">All Caught Up!</h4>
              <p className="text-xs text-slate-400">
                You have no pending friend requests waiting for your response.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div
                  key={req.user_id}
                  className="p-4 rounded-2xl bg-surface-100/90 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-500/30 transition-all shadow-md"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-rose-500 p-0.5">
                      <div className="w-full h-full bg-surface-200 rounded-[10px] flex items-center justify-center font-bold text-white uppercase text-xs">
                        {req.fullname?.[0] || req.username?.[0] || "?"}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white">
                          {req.fullname || req.username}
                        </p>
                        <span className="text-xs text-indigo-300 font-mono">
                          @{req.username}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Sent on {formatDate(req.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleAcceptRequest(req.user_id)}
                      isLoading={processingRequestId === req.user_id}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                    >
                      Accept
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRejectRequest(req.user_id)}
                      isLoading={processingRequestId === req.user_id}
                      leftIcon={<X className="w-3.5 h-3.5 text-rose-400" />}
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Add Friend Form */}
      {activeTab === "add" && (
        <div className="rounded-3xl bg-surface-100/90 border border-white/10 p-6 sm:p-8 shadow-xl backdrop-blur-xl space-y-6 max-w-2xl mx-auto">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-indigo-400" />
              Send Friend Request
            </h3>
            <p className="text-xs text-slate-400">
              Enter the unique User ID (UUID) of the user you want to connect with.
            </p>
          </div>

          {/* Current User ID Discovery Section */}
          <div className="p-4 rounded-2xl bg-surface-50 border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs">
                <Sparkles className="w-4 h-4" />
                <span>Your Shareable User ID</span>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">@{user?.username}</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-surface-200/90 border border-white/5 font-mono text-xs text-slate-300">
              <span className="truncate flex-1 select-all">{currentUserId || "Loading ID..."}</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleCopyUserId}
                leftIcon={isCopiedUserId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                className="shrink-0 h-7 text-[11px] px-2.5"
              >
                {isCopiedUserId ? "Copied" : "Copy ID"}
              </Button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Give this ID to your friends so they can send you a friend request.
            </p>
          </div>

          <form onSubmit={handleSendFriendRequest} className="space-y-4">
            <Input
              label="Recipient User ID (UUID)"
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
              value={receiverId}
              onChange={(e) => setReceiverId(e.target.value)}
              leftIcon={<UserPlus className="w-4 h-4" />}
              required
              helperText="Paste the exact User ID provided by your friend."
            />

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={isSendingRequest}
                leftIcon={<Send className="w-4 h-4" />}
              >
                Send Request
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Remove Friend Confirm Modal */}
      <ConfirmModal
        isOpen={!!friendToRemove}
        onClose={() => setFriendToRemove(null)}
        onConfirm={handleRemoveFriendConfirm}
        title="Remove Friend?"
        description={`Are you sure you want to remove ${friendToRemove?.fullname || friendToRemove?.username} from your friends list?`}
        confirmText="Remove Connection"
        variant="danger"
        isLoading={isRemoving}
      />
    </div>
  );
}
