"use client";

import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { GifItem } from "@/types";
import { formatDate } from "@/lib/utils";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { getApiErrorMessage } from "@/lib/errors";
import {
  Download,
  Share2,
  Copy,
  Check,
  Globe,
  Lock,
  Trash2,
  Film,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";

interface GifDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  gif: GifItem | null;
  onShare: (gif: GifItem) => void;
  onDelete: (gif: GifItem) => void;
  onToggleVisibility: (gif: GifItem) => void;
}

export function GifDetailModal({
  isOpen,
  onClose,
  gif,
  onShare,
  onDelete,
  onToggleVisibility,
}: GifDetailModalProps) {
  const [currentGif, setCurrentGif] = useState<GifItem | null>(gif);
  const [previewMode, setPreviewMode] = useState<"gif" | "thumbnail">("gif");
  const [gifBlobUrl, setGifBlobUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const { success: toastSuccess, error: toastError } = useToast();

  useEffect(() => {
    setCurrentGif(gif);
    setPreviewMode("gif");
  }, [gif]);

  useEffect(() => {
    let isMounted = true;
    let createdUrl: string | null = null;

    if (!currentGif) return;

    if (previewMode === "gif") {
      api.getGifBlob(currentGif.key)
        .then((blob) => {
          if (isMounted) {
            createdUrl = URL.createObjectURL(blob);
            setGifBlobUrl(createdUrl);
          }
        })
        .catch(() => {});
    } else {
      api.getGifThumbnailUrl(currentGif.key)
        .then((url) => {
          if (isMounted && url) {
            setThumbnailUrl(url);
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [previewMode, currentGif]);

  if (!currentGif) return null;

  const isPublic = Boolean(currentGif.is_public);
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || "";
  const directGifUrl = `${base}/gifs/me/${currentGif.key}`;
  const displayUrl = previewMode === "thumbnail" ? thumbnailUrl : gifBlobUrl;
  const hasThumb = Boolean(currentGif.thumbnail_url && currentGif.thumbnail_url.trim().length > 0);

  const handleCopy = async () => {
    const urlToCopy = previewMode === "thumbnail" && thumbnailUrl ? thumbnailUrl : directGifUrl;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setIsCopied(true);
      toastSuccess(
        "Link Copied!",
        previewMode === "thumbnail" ? "Thumbnail URL copied." : "Direct GIF URL copied."
      );
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toastError("Copy Failed", "Could not copy link.");
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const downloadUrl = await api.getGifDownloadUrl(currentGif.key);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `${currentGif.name || currentGif.key}.gif`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toastSuccess("Download Started", "Downloading GIF file.");
    } catch (err: any) {
      toastError("Download Failed", getApiErrorMessage(err, "Could not generate download link."));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={currentGif.name || "GIF Details"}
      description={`Unique Key: ${currentGif.key}`}
      maxWidth="lg"
    >
      <div className="space-y-5 pt-1">
        {/* GIF / Thumbnail Preview Switcher Header */}
        {hasThumb && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Viewing Mode</span>
            <div className="flex items-center p-1 rounded-xl bg-surface-50 border border-white/5 text-xs">
              <button
                type="button"
                onClick={() => setPreviewMode("gif")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  previewMode === "gif"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Playing GIF</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("thumbnail")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  previewMode === "thumbnail"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Static Thumbnail</span>
              </button>
            </div>
          </div>
        )}

        {/* Media Preview Screen - Plays the GIF */}
        <div className="relative aspect-video max-h-[400px] w-full rounded-2xl bg-black/90 border border-white/10 flex items-center justify-center overflow-hidden p-2">
          {displayUrl ? (
            <img
              key={displayUrl}
              src={displayUrl}
              alt={currentGif.name || currentGif.key}
              className="max-h-full max-w-full object-contain rounded-lg shadow-2xl animate-in fade-in duration-200"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
              <span className="text-xs font-medium">Loading GIF animation...</span>
            </div>
          )}
        </div>

        {/* Metadata Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-surface-50 border border-white/5 text-xs">
          <div>
            <span className="text-[11px] text-slate-400 block font-medium">Status</span>
            <div className="mt-1">
              <Badge variant={isPublic ? "public" : "private"} size="sm">
                {isPublic ? "Public" : "Private"}
              </Badge>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block font-medium">Downloads</span>
            <span className="font-mono font-bold text-white mt-1 block">
              {currentGif.download ?? 0}
            </span>
          </div>

          <div className="col-span-2">
            <span className="text-[11px] text-slate-400 block font-medium">Created On</span>
            <span className="text-slate-200 mt-1 block truncate">
              {formatDate(currentGif.created_at)}
            </span>
          </div>
        </div>

        {/* Actions Grid */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/5">
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownload}
              isLoading={isDownloading}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Download GIF
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              leftIcon={isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            >
              {isCopied ? "Copied" : previewMode === "thumbnail" ? "Copy Thumb" : "Copy URL"}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => onShare(currentGif)}
              leftIcon={<Share2 className="w-4 h-4 text-cyan-400" />}
            >
              Share
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleVisibility(currentGif)}
              leftIcon={isPublic ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Globe className="w-3.5 h-3.5 text-emerald-400" />}
            >
              {isPublic ? "Make Private" : "Make Public"}
            </Button>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={() => onDelete(currentGif)}
            leftIcon={<Trash2 className="w-4 h-4" />}
          >
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
}
