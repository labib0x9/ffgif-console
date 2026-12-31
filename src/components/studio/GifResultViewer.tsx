"use client";

import React, { useState, useEffect } from "react";
import {
  Download,
  Share2,
  Copy,
  Check,
  Globe,
  Lock,
  Bookmark,
  BookmarkCheck,
  RotateCcw,
  Sparkles,
  Loader2,
  Film,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { GifItem } from "@/types";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { ShareModal } from "@/components/library/ShareModal";

import { getApiErrorMessage, isPreconditionError } from "@/lib/errors";

interface GifResultViewerProps {
  gif: GifItem;
  onReset: () => void;
  onUpdateGif?: (updated: GifItem) => void;
}

export function GifResultViewer({ gif, onReset, onUpdateGif }: GifResultViewerProps) {
  const [currentGif, setCurrentGif] = useState<GifItem>(gif);
  const [previewMode, setPreviewMode] = useState<"gif" | "thumbnail">("gif");
  const [gifMediaUrl, setGifMediaUrl] = useState<string | null>(null);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [isLoadingMedia, setIsLoadingMedia] = useState(true);
  const [isCopied, setIsCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isImageLoaded, setIsImageLoaded] = useState(false);

  const { success: toastSuccess, error: toastError } = useToast();

  useEffect(() => {
    let isMounted = true;
    setIsLoadingMedia(true);
    setIsImageLoaded(false);

    // 1. Short-lived presigned URL for the GIF (GET /v1/gifs/me/{key}/media)
    api.getGifMediaUrl(currentGif.key)
      .then((url) => {
        if (isMounted) {
          setGifMediaUrl(url);
          setIsLoadingMedia(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setIsLoadingMedia(false);
          toastError("Playback Error", getApiErrorMessage(err, "Could not load GIF playback."));
        }
      });

    // 2. Fetch presigned thumbnail URL from MinIO (GET /v1/gifs/me/{key}/thumbnail)
    api.getGifThumbnailUrl(currentGif.key)
      .then((url) => {
        if (isMounted && url) {
          setThumbnailUrl(url);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentGif.key, toastError]);

  const handleCopyLink = async () => {
    try {
      // Presigned URLs expire; use Share for a lasting link.
      const urlToCopy = previewMode === "thumbnail" && thumbnailUrl ? thumbnailUrl : gifMediaUrl;
      if (!urlToCopy) {
        toastError("Copy Failed", "The GIF is still loading.");
        return;
      }
      await navigator.clipboard.writeText(urlToCopy);
      setIsCopied(true);
      toastSuccess("Temporary Link Copied", "This link expires soon. Use Share to send a lasting link.");
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      toastError("Copy Failed", "Could not copy link to clipboard.");
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const downloadUrl = await api.getGifDownloadUrl(currentGif.key);

      if (!downloadUrl) {
        toastError("Download Failed", "No download URL available.");
        return;
      }

      // Trigger direct download
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `${currentGif.name || currentGif.key}.gif`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      toastSuccess("Download Started", "Your GIF is downloading now.");
    } catch (err: any) {
      toastError("Download Failed", getApiErrorMessage(err, "Could not generate download URL."));
    } finally {
      setIsDownloading(false);
    }
  };

  const handleToggleVisibility = async () => {
    const nextIsPublic = !currentGif.is_public;
    const ifMatch = currentGif.updated_at || currentGif.etag;
    setIsTogglingVisibility(true);
    try {
      const saved = await api.updateGif(currentGif.key, { is_public: nextIsPublic }, ifMatch);
      // Keep the new updated_at: it is the ETag for the next change.
      const updated: GifItem = {
        ...currentGif,
        is_public: saved?.is_public ?? nextIsPublic,
        ...(saved?.updated_at ? { updated_at: saved.updated_at, etag: undefined } : {}),
      };
      setCurrentGif(updated);
      onUpdateGif?.(updated);
      toastSuccess("Visibility Updated", `GIF is now ${nextIsPublic ? "public" : "private"}.`);
    } catch (err: any) {
      if (isPreconditionError(err)) {
        toastError("Conflict (412)", "GIF was modified in another session. Re-fetching latest details.");
        try {
          const { gif: fresh } = await api.getGifByKey(currentGif.key);
          if (fresh) {
            setCurrentGif(fresh);
            onUpdateGif?.(fresh);
          }
        } catch {
          // ignore
        }
      } else {
        toastError("Update Failed", getApiErrorMessage(err, "Could not change visibility."));
      }
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (isSaved) return;
    setIsSaving(true);
    try {
      await api.saveRecentGif(currentGif.key);
      setIsSaved(true);
      toastSuccess("Saved to Library", "This GIF is now permanently stored in your library.");
    } catch (err: any) {
      toastError("Save Failed", getApiErrorMessage(err, "Could not save to library."));
    } finally {
      setIsSaving(false);
    }
  };

  const isPublic = Boolean(currentGif.is_public);
  const displaySrc = previewMode === "thumbnail" ? thumbnailUrl : gifMediaUrl;

  return (
    <div className="rounded-3xl bg-surface-100/90 border border-white/10 p-6 shadow-2xl backdrop-blur-xl space-y-6 animate-in fade-in zoom-in-95 duration-300">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 p-0.5 shadow-lg shadow-indigo-500/30">
            <div className="w-full h-full bg-surface-200 rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-indigo-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white tracking-tight">
                {currentGif.name || "Converted GIF Output"}
              </h3>
              <Badge variant={isPublic ? "public" : "private"} size="sm">
                {isPublic ? "Public" : "Private"}
              </Badge>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">Key: {currentGif.key}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {thumbnailUrl && (
            <div className="flex items-center p-1 rounded-xl bg-surface-50 border border-white/5 text-xs">
              <button
                type="button"
                onClick={() => setPreviewMode("gif")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-all ${
                  previewMode === "gif"
                    ? "bg-indigo-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Film className="w-3 h-3" />
                <span>GIF</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("thumbnail")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-all ${
                  previewMode === "thumbnail"
                    ? "bg-indigo-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Thumb</span>
              </button>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={onReset}
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            Create Another GIF
          </Button>
        </div>
      </div>

      {/* Main GIF Playback Screen */}
      <div className="relative aspect-video max-h-[480px] w-full rounded-2xl overflow-hidden bg-black/90 border border-white/10 shadow-inner flex items-center justify-center p-2">
        {displaySrc ? (
          <img
            key={displaySrc}
            src={displaySrc}
            alt={currentGif.name || "Converted GIF"}
            onLoad={() => setIsImageLoaded(true)}
            className={`max-h-full max-w-full object-contain rounded-lg shadow-2xl transition-opacity duration-300 ${
              isImageLoaded ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            <span className="text-xs font-medium">
              {isLoadingMedia ? "Loading converted GIF with auth..." : "No media preview available"}
            </span>
          </div>
        )}

        {/* Floating Quick Copy Link Pill */}
        {displaySrc && (
          <div className="absolute top-4 right-4">
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/15 text-xs text-white flex items-center gap-1.5 transition-all shadow-lg"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? "Copied!" : "Copy Link"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
        {/* Instant Download */}
        <Button
          variant="primary"
          onClick={handleDownload}
          isLoading={isDownloading}
          leftIcon={<Download className="w-4 h-4" />}
          className="col-span-2 sm:col-span-1 shadow-lg shadow-indigo-600/20"
        >
          Download GIF
        </Button>

        {/* Copy Direct Link */}
        <Button
          variant="secondary"
          onClick={handleCopyLink}
          leftIcon={isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
        >
          {isCopied ? "Copied" : "Copy URL"}
        </Button>

        {/* Share with User */}
        <Button
          variant="secondary"
          onClick={() => setShareModalOpen(true)}
          leftIcon={<Share2 className="w-4 h-4 text-cyan-400" />}
        >
          Share
        </Button>

        {/* Toggle Public/Private */}
        <Button
          variant="outline"
          onClick={handleToggleVisibility}
          isLoading={isTogglingVisibility}
          leftIcon={isPublic ? <Globe className="w-4 h-4 text-emerald-400" /> : <Lock className="w-4 h-4 text-amber-400" />}
        >
          {isPublic ? "Make Private" : "Make Public"}
        </Button>

        {/* Save to Permanent Library */}
        <Button
          variant={isSaved ? "glass" : "outline"}
          onClick={handleSaveToLibrary}
          isLoading={isSaving}
          disabled={isSaved}
          leftIcon={isSaved ? <BookmarkCheck className="w-4 h-4 text-emerald-400" /> : <Bookmark className="w-4 h-4" />}
        >
          {isSaved ? "Saved in Library" : "Save to Library"}
        </Button>
      </div>

      {/* Share Modal Dialog */}
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        gifKey={currentGif.key}
        gifName={currentGif.name}
      />
    </div>
  );
}

