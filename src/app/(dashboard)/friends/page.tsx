"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  UserPlus,
  Clock,
  Search,
  Check,
  X,
  Trash2,
  ExternalLink,
  Film,
  Sparkles,
  ShieldCheck,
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
        api.listFriends().catch(() => []),
        api.listPendingFriendRequests().catch(() => []),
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
                  className="h-32 rounded-3xl bg-surface-100 border border-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-surface-100/50 border border-white/10 space-y-4 max-w-md mx-auto my-8">
              <div className="w-16 h-16 rounded-2xl bg-surface-50 border border-white/10 text-indigo-400 flex items-center justify-center mx-auto shadow-xl">
                <Users className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">No Friends Found</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {searchQuery
                    ? `No friends matching "${searchQuery}".`
                    : "You haven't added any friends yet. Connect with other users to share and view creations!"}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveTab("add")}
                leftIcon={<UserPlus className="w-4 h-4" />}
              >
                Send a Friend Request
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFriends.map((friend) => (
                <div
                  key={friend.user_id}
                  className="p-5 rounded-3xl bg-surface-100/90 border border-white/10 hover:border-indigo-500/30 transition-all shadow-xl flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-sm font-bold text-white uppercase shrink-0 shadow-md ring-2 ring-white/10">
                        {friend.fullname
                          ? friend.fullname.charAt(0)
                          : friend.username
                          ? friend.username.charAt(0)
                          : "U"}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white truncate">
                          {friend.fullname || friend.username}
                        </h4>
                        <p className="text-xs text-indigo-300 font-mono truncate">
                          @{friend.username}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Connected {formatDate(friend.created_at)}
                        </p>
                      </div>
                    </div>

                    <Badge variant="success" size="sm">
                      Friend
                    </Badge>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <Link
                      href={`/user/${friend.user_id}`}
                      className="flex-1"
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        leftIcon={<Film className="w-3.5 h-3.5 text-cyan-400" />}
                      >
                        Public GIFs
                      </Button>
                    </Link>

                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setFriendToRemove(friend)}
                      title="Remove Friend"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Pending Requests */}
      {activeTab === "requests" && (
        <div className="space-y-4">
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
              <div className="w-14 h-14 rounded-2xl bg-surface-50 border border-white/10 text-slate-400 flex items-center justify-center mx-auto">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white">No Pending Requests</h3>
              <p className="text-xs text-slate-400">
                You have no incoming friend requests right now.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div
                  key={req.user_id}
                  className="p-4 rounded-2xl bg-surface-100/90 border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white uppercase shrink-0 shadow-md">
                      {req.fullname ? req.fullname.charAt(0) : req.username.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white truncate">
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
              Enter the unique User ID or registered email of the user you want to connect with.
            </p>
          </div>

          <form onSubmit={handleSendFriendRequest} className="space-y-4">
            <Input
              label="Recipient User ID"
              placeholder="e.g. usr_9948abc or user identifier"
              value={receiverId}
              onChange={(e) => setReceiverId(e.target.value)}
              leftIcon={<UserPlus className="w-4 h-4" />}
              required
              helperText="You can find your colleagues' User ID on their profile or ask them to share it."
            />

            <div className="p-3.5 rounded-2xl bg-surface-50 border border-white/5 space-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-2 text-indigo-300 font-semibold">
                <Sparkles className="w-4 h-4" />
                <span>Your Account Info</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Share your username <strong className="text-white">@{user?.username}</strong> with friends so they can add you back.
              </p>
            </div>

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
