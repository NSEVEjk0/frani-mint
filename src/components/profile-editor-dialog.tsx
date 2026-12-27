"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AccountPublic } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { processAndUploadImage } from "@/lib/client/media";
import { useWallet } from "@/components/providers/wallet-provider";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ProfileEditorDialog({
  open,
  onOpenChange,
  mode = "edit",
  initial,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "onboarding" | "edit";
  initial?: AccountPublic | null;
  onSaved?: (account: AccountPublic) => void;
}) {
  const router = useRouter();
  const { account, setAccount, ensureAuth } = useWallet();
  const base = initial ?? account;
  const [displayName, setDisplayName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null | undefined>(undefined);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [bannerMediaId, setBannerMediaId] = useState<string | null | undefined>(undefined);
  const [uploading, setUploading] = useState<"avatar" | "banner" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const avatarInput = useRef<HTMLInputElement | null>(null);
  const bannerInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(base?.displayName && base.displayName !== "Unicity Collector" ? base.displayName : "");
    setHandle(base?.handle ?? "");
    setBio(base?.bio ?? "");
    setWebsite(base?.website ?? "");
    setXHandle(base?.xHandle ?? "");
    setAvatarUrl(base?.avatarUrl ?? null);
    setBannerUrl(base?.bannerUrl ?? null);
    setAvatarMediaId(undefined);
    setBannerMediaId(undefined);
    setError("");
  }, [open, base?.chainPubkey]);

  async function handleImage(file: File | undefined | null, kind: "avatar" | "banner") {
    if (!file) return;
    setUploading(kind);
    setError("");
    try {
      const uploaded = await processAndUploadImage(file);
      if (kind === "avatar") {
        setAvatarUrl(uploaded.url);
        setAvatarMediaId(uploaded.id);
      } else {
        setBannerUrl(uploaded.url);
        setBannerMediaId(uploaded.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The image could not be uploaded.");
    } finally {
      setUploading(null);
    }
  }

  async function handleSave() {
    setError("");
    if (displayName.trim().length < 2) {
      setError("Enter a display name with at least two characters.");
      return;
    }
    if (!/^[a-z0-9][a-z0-9_-]{2,19}$/.test(handle.trim().toLowerCase())) {
      setError("Handles use 3 to 20 lowercase letters, numbers, underscores, or hyphens, and start with a letter or number.");
      return;
    }
    if (website.trim() && !/^https?:\/\/[^\s]+$/i.test(website.trim())) {
      setError("Enter a complete website URL beginning with http:// or https://.");
      return;
    }
    setSaving(true);
    try {
      await ensureAuth();
      const payload: Record<string, unknown> = {
        displayName: displayName.trim(),
        handle: handle.trim().toLowerCase(),
        bio: bio.trim(),
        website: website.trim() ? website.trim() : null,
        xHandle: xHandle.trim() ? xHandle.trim().replace(/^@/, "") : null,
      };
      if (avatarMediaId !== undefined) payload.avatarMediaId = avatarMediaId;
      if (bannerMediaId !== undefined) payload.bannerMediaId = bannerMediaId;
      const result = await apiFetch<{ account: AccountPublic }>("/api/accounts/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setAccount(result.account);
      onSaved?.(result.account);
      toast.success(mode === "onboarding" ? "Profile ready. Welcome to Frani Mint." : "Profile updated.");
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === "onboarding" ? "Set up your studio profile" : "Edit profile"}</DialogTitle>
          <DialogDescription>
            {mode === "onboarding"
              ? "Choose how collectors will recognize you across the marketplace. You can change every detail later from your profile."
              : "Update how your name, story, and links appear on your creator page and beside your works."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl border border-border/80">
            <div className="relative h-28 bg-[linear-gradient(120deg,#1b1712,#2a2117_52%,#15120e)] sm:h-32">
              {bannerUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={bannerUrl} alt="Profile banner" className="h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(circle_at_25%_30%,rgba(213,193,154,0.3),transparent_50%),radial-gradient(circle_at_80%_70%,rgba(166,139,95,0.18),transparent_55%)]" />
              )}
            </div>
            <div className="flex items-end gap-3 px-4 pb-4">
              <div className="-mt-8">
                <Avatar name={displayName || "New creator"} src={avatarUrl} size={72} className="border-2 border-card shadow-xl" />
              </div>
              <div className="ml-auto flex flex-wrap gap-2 pb-1">
                <input
                  ref={bannerInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleImage(e.target.files?.[0], "banner")}
                />
                <input
                  ref={avatarInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleImage(e.target.files?.[0], "avatar")}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => avatarInput.current?.click()} disabled={uploading !== null}>
                  {uploading === "avatar" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                  Avatar
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => bannerInput.current?.click()} disabled={uploading !== null}>
                  {uploading === "banner" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                  Banner
                </Button>
                {avatarUrl ? (
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove avatar" onClick={() => { setAvatarUrl(null); setAvatarMediaId(null); }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                placeholder="How collectors see you"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-handle">Handle</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                <Input
                  id="profile-handle"
                  placeholder="your-studio"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                  maxLength={20}
                  className="pl-7 font-mono text-[13px]"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">Your page lives at /creators/{handle || "handle"}.</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="profile-bio">Short biography</Label>
              <span className="text-[11px] text-muted-foreground">{bio.length} / 280</span>
            </div>
            <Textarea
              id="profile-bio"
              placeholder="Describe your practice, the ideas behind your collections, and what collectors can expect from your studio."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              rows={3}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-website">Website</Label>
              <Input
                id="profile-website"
                placeholder="https://yourstudio.com"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-x">X handle</Label>
              <Input
                id="profile-x"
                placeholder="@yourstudio"
                value={xHandle}
                onChange={(e) => setXHandle(e.target.value)}
                maxLength={16}
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              {mode === "onboarding" ? "Finish later" : "Cancel"}
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving || uploading !== null} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "Saving profile…" : mode === "onboarding" ? "Enter Frani Mint" : "Save changes"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
