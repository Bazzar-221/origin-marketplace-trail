"use client";

import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { X, Upload, Image, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";

export type AvatarSize = "sm" | "md" | "lg";

const sizeClass: Record<AvatarSize, string> = {
  sm: "size-10",
  md: "size-16",
  lg: "size-24",
};

const sizeLabel: Record<AvatarSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-lg",
};

function getInitials(name?: string): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase())
    .slice(0, 2)
    .join("");
}

interface ProfileImageUploadProps {
  src?: string | null | undefined;
  name?: string;
  size?: AvatarSize;
  onChange?: (avatarUrl: string) => void;
  className?: string;
  disabled?: boolean;
}

export function ProfileImageUpload({
  src,
  name,
  size = "md",
  onChange,
  className,
  disabled = false,
}: ProfileImageUploadProps) {
  const { account, uploadAvatar, removeAvatar, ready } = useAccount();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputId = useId();
  const currentAvatar = src ?? account?.avatarUrl ?? null;
  const hasImage = Boolean(currentAvatar);
  const clearPreview = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setProgress(0);
  }, [previewUrl]);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const handleFileSelect = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const mime = file.type.toLowerCase();
    if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
      const message = "Only JPEG, PNG and WebP images are allowed.";
      setErrorMessage(message);
      toast.error(message);
      return;
    }
    const maxMb = 5;
    if (file.size > maxMb * 1024 * 1024) {
      const message = `Image must be under ${maxMb} MB.`;
      setErrorMessage(message);
      toast.error(message);
      return;
    }
    setErrorMessage("");
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }, []);

  const rampProgress = useCallback(() => {
    if (progressTimer.current) clearInterval(progressTimer.current);
    setProgress(0);
    let p = 5;
    progressTimer.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return prev;
        return prev + 5;
      });
    }, 120);
  }, []);

  const stopProgress = useCallback(() => {
    if (progressTimer.current) {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
    setProgress(100);
    setTimeout(() => setProgress(0), 300);
  }, []);

  const handleUpload = useCallback(async () => {
    if (!pendingFile) return;
    if (!ready) {
      toast.error("Account not ready. Please sign in again.");
      return;
    }
    setUploading(true);
    rampProgress();
    try {
      const { avatarUrl } = await uploadAvatar(pendingFile);
      stopProgress();
      setUploading(false);
      clearPreview();
      onChange?.(avatarUrl);
      toast.success("Profile picture uploaded.");
    } catch (error) {
      stopProgress();
      setUploading(false);
      const message = error instanceof Error ? error.message : "Failed to upload profile picture.";
      setErrorMessage(message);
      toast.error(message);
    }
  }, [pendingFile, ready, uploadAvatar, rampProgress, stopProgress, clearPreview, onChange]);

  const handleRemove = useCallback(async () => {
    if (!ready) {
      toast.error("Account not ready. Please sign in again.");
      return;
    }
    setUploading(true);
    try {
      await removeAvatar();
      setUploading(false);
      clearPreview();
      onChange?.("");
      toast.success("Profile picture removed.");
    } catch (error) {
      setUploading(false);
      const message = error instanceof Error ? error.message : "Failed to remove profile picture.";
      setErrorMessage(message);
      toast.error(message);
    }
  }, [ready, removeAvatar, clearPreview, onChange]);

  const displayName = name ?? account?.displayName ?? "";
  const initials = getInitials(displayName);

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="relative shrink-0">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full border overflow-hidden",
            sizeClass[size],
            hasImage || previewUrl ? "border-primary" : "border-border",
          )}
        >
          {previewUrl || currentAvatar ? (
            <img
              src={previewUrl || currentAvatar || undefined}
              alt="Profile picture"
              className="size-full object-cover block"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-muted text-muted-foreground">
              <span className={cn("font-semibold", sizeLabel[size])}>{initials}</span>
            </div>
          )}
          {!disabled && hasImage && (
            <button
              type="button"
              disabled={uploading}
              onClick={handleRemove}
              aria-label="Remove profile picture"
              className="absolute top-0 right-0 flex size-5 items-center justify-center rounded-full bg-red-900 text-white text-[10px] ring-2 ring-red-900 hover:bg-red-800 transition"
              title="Remove profile picture"
            >
              <X className="size-3" aria-hidden="true" />
              <span className="sr-only">Remove profile picture</span>
            </button>
          )}
          {!disabled && pendingFile && (
            <button
              type="button"
              disabled={uploading}
              onClick={clearPreview}
              aria-label="Cancel selected image"
              className="absolute top-0 right-0 flex size-5 items-center justify-center rounded-full bg-[#252525] text-white text-[10px] ring-2 ring-[#252525] hover:bg-[#1a1a1a] transition"
              title="Cancel selected image"
            >
              <X className="size-3" aria-hidden="true" />
              <span className="sr-only">Cancel selected image</span>
            </button>
          )}
          {!disabled && !pendingFile && !hasImage && (
            <button
              type="button"
              onClick={() => document.getElementById(inputId)?.click()}
              aria-label="Upload profile picture"
              className="absolute bottom-0 right-0 flex size-6 items-center justify-center rounded-full bg-gold text-[#252525] text-xs font-semibold ring-2 ring-gold hover:bg-gold/90 transition shadow-sm"
            >
              <Upload className="size-3.5" aria-hidden="true" />
            </button>
          )}
          {!disabled && !pendingFile && hasImage && (
            <button
              type="button"
              onClick={() => document.getElementById(inputId)?.click()}
              aria-label="Change profile picture"
              className="absolute bottom-0 right-0 flex size-6 items-center justify-center rounded-full bg-gold text-[#252525] text-xs font-semibold ring-2 ring-gold hover:bg-gold/90 transition shadow-sm"
            >
              <Upload className="size-3.5" aria-hidden="true" />
            </button>
          )}
          {uploading && (
            <div className="absolute bottom-0 right-0 flex size-6 items-center justify-center rounded-full bg-white text-[#252525] text-[10px] ring-1 ring-border shadow-sm animate-spin">
              <RefreshCw className="size-3.5" aria-hidden="true" />
            </div>
          )}
        </div>
        {uploading && (
          <Progress
            value={progress}
            className="w-24 h-1.5 absolute top-full left-1/2 -translate-x-1/2 mt-1.5 overflow-hidden rounded-full"
          />
        )}
      </div>

      {!disabled && !pendingFile && !uploading ? (
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileSelect}
          className="sr-only"
        />
      ) : null}

      {pendingFile && !uploading && (
        <div className="flex flex-col items-center gap-2 w-full max-w-xs">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 p-2">
            <Image className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm truncate">{pendingFile.name}</span>
          </div>
          <div className="flex gap-2 w-full">
            <Button
              type="button"
              variant="default"
              onClick={handleUpload}
              disabled={uploading}
              className="flex-1 rounded-full bg-[#252525] text-white hover:bg-[#1a1a1a]"
            >
              Confirm upload
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={clearPreview}
              className="rounded-full text-[#252525]"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {errorMessage && (
        <p role="alert" className="max-w-xs text-center text-xs font-medium text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
