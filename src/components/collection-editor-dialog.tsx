"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CollectionCard } from "@/lib/shared/types";
import { COLLECTION_CATEGORIES } from "@/lib/shared/constants";
import { apiFetch } from "@/lib/client/api";
import { processAndUploadImage } from "@/lib/client/media";
import { useWallet } from "@/components/providers/wallet-provider";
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
import { Avatar } from "@/components/avatar";

export function CollectionEditorDialog({
  open,
  onOpenChange,
  collection,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collection?: CollectionCard | null;
  onSaved?: (collection: CollectionCard) => void;
}) {
  const router = useRouter();
  const { ensureAuth } = useWallet();
  const editing = Boolean(collection);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("Art");
  const [royaltyPercent, setRoyaltyPercent] = useState("5");
  const [website, setWebsite] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [avatarMediaId, setAvatarMediaId] = useState<string | null | undefined>(undefined);
  const [coverMediaId, setCoverMediaId] = useState<string | null | undefined>(undefined);
  const [uploading, setUploading] = useState<"avatar" | "cover" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const avatarInput = useRef<HTMLInputElement | null>(null);
  const coverInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(collection?.name ?? "");
    setDescription(collection?.description ?? "");
    setCategory(collection?.category ?? "Art");
    setRoyaltyPercent(String(((collection?.royaltyBps ?? 500) / 100).toFixed(0)));
    setWebsite(collection?.website ?? "");
    setXHandle(collection?.xHandle ?? "");
    setAvatarUrl(collection?.avatarUrl ?? null);
    setCoverUrl(collection?.coverUrl ?? null);
    setAvatarMediaId(undefined);
    setCoverMediaId(undefined);
    setError("");
  }, [open, collection]);

  async function handleImage(file: File | undefined | null, kind: "avatar" | "cover") {
    if (!file) return;
    setUploading(kind);
    setError("");
    try {
      const uploaded = await processAndUploadImage(file);
      if (kind === "avatar") {
        setAvatarUrl(uploaded.url);
        setAvatarMediaId(uploaded.id);
      } else {
        setCoverUrl(uploaded.url);
        setCoverMediaId(uploaded.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The image could not be uploaded.");
    } finally {
      setUploading(null);
    }
  }

  async function handleSave() {
    setError("");
    if (name.trim().length < 2) {
      setError("Give the collection a name with at least two characters.");
      return;
    }
    const percent = Number(royaltyPercent);
    if (!Number.isFinite(percent) || percent < 0 || percent > 15) {
      setError("Creator royalty must be between 0% and 15%.");
      return;
    }
    if (website.trim() && !/^https?:\/\/[^\s]+$/i.test(website.trim())) {
      setError("Enter a complete website URL beginning with http:// or https://.");
      return;
    }
    const payload: Record<string, unknown> = {
      name: name.trim(),
      description: description.trim(),
      category,
      royaltyBps: Math.round(percent * 100),
      website: website.trim() || null,
      xHandle: xHandle.trim() ? xHandle.trim().replace(/^@/, "") : null,
    };
    if (avatarMediaId !== undefined) payload.avatarMediaId = avatarMediaId;
    if (coverMediaId !== undefined) payload.coverMediaId = coverMediaId;
    setSaving(true);
    try {
      await ensureAuth();
      const result = editing && collection
        ? await apiFetch<{ collection: CollectionCard }>(`/api/collections/${collection.slug}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiFetch<{ collection: CollectionCard }>("/api/collections", {
            method: "POST",
            body: JSON.stringify(payload),
          });
      toast.success(editing ? "Collection updated." : "Collection created.");
      onSaved?.(result.collection);
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The collection could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit collection" : "Create a collection"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Refine the title, story, imagery, and royalty terms that collectors see on the collection page."
              : "A collection gives related works a shared home, a dedicated page, and consistent royalty terms. You can create it now and mint into it immediately."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl border border-border/80">
            <div className="relative h-28 bg-[linear-gradient(120deg,#1b1712,#2a2117_52%,#15120e)] sm:h-32">
              {coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverUrl} alt="Collection cover" className="h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 opacity-70 [background-image:radial-gradient(circle_at_28%_35%,rgba(213,193,154,0.28),transparent_50%),radial-gradient(circle_at_78%_65%,rgba(166,139,95,0.2),transparent_55%)]" />
              )}
            </div>
            <div className="flex items-end gap-3 px-4 pb-4">
              <div className="-mt-8">
                <Avatar name={name || "New collection"} src={avatarUrl} seed={collection?.id || name} size={64} shape="rounded" className="rounded-2xl border-2 border-card shadow-xl" />
              </div>
              <div className="ml-auto flex flex-wrap gap-2 pb-1">
                <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleImage(e.target.files?.[0], "avatar")} />
                <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleImage(e.target.files?.[0], "cover")} />
                <Button type="button" variant="outline" size="sm" onClick={() => avatarInput.current?.click()} disabled={uploading !== null}>
                  {uploading === "avatar" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} Mark
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => coverInput.current?.click()} disabled={uploading !== null}>
                  {uploading === "cover" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} Cover
                </Button>
                {avatarUrl ? (
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove mark" onClick={() => { setAvatarUrl(null); setAvatarMediaId(null); }}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="collection-name">Collection name</Label>
            <Input id="collection-name" placeholder="e.g. Quiet Machines" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="collection-description">Description</Label>
              <span className="text-[11px] text-muted-foreground">{description.length} / 1000</span>
            </div>
            <Textarea
              id="collection-description"
              placeholder="Describe the idea behind this body of work, the process, the edition structure, and what collectors should know before they acquire a piece."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              rows={4}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="collection-category">Category</Label>
              <select id="collection-category" value={category} onChange={(e) => setCategory(e.target.value)} className="field appearance-none">
                {COLLECTION_CATEGORIES.map((item) => (
                  <option key={item} value={item} className="bg-card">{item}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="collection-royalty">Creator royalty</Label>
              <div className="relative">
                <Input
                  id="collection-royalty"
                  type="number"
                  min={0}
                  max={15}
                  step={0.5}
                  value={royaltyPercent}
                  onChange={(e) => setRoyaltyPercent(e.target.value)}
                  className="pr-8 font-mono"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Paid to the creator in the same checkout whenever a piece resells. Between 0% and 15%.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="collection-website">Website</Label>
              <Input id="collection-website" placeholder="https://…" value={website} onChange={(e) => setWebsite(e.target.value)} maxLength={200} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="collection-x">X handle</Label>
              <Input id="collection-x" placeholder="@studio" value={xHandle} onChange={(e) => setXHandle(e.target.value)} maxLength={16} />
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={handleSave} disabled={saving || uploading !== null} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "Saving…" : editing ? "Save collection" : "Create collection"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
