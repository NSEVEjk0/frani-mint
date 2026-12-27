"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { AccountProfile } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { ShareButton } from "@/components/share-button";
import { ProfileEditorDialog } from "@/components/profile-editor-dialog";

export function CreatorActions({ profile }: { profile: AccountProfile }) {
  const router = useRouter();
  const { wallet, ensureAuth, openConnect } = useWallet();
  const [following, setFollowing] = useState(profile.isFollowing);
  const [followers, setFollowers] = useState(profile.stats.followers);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  async function toggleFollow() {
    if (!wallet || wallet.status !== "connected") {
      openConnect();
      return;
    }
    setBusy(true);
    try {
      await ensureAuth();
      const result = await apiFetch<{ following: boolean; followers: number }>(
        `/api/accounts/${profile.handle}/follow`,
        { method: "POST" }
      );
      setFollowing(result.following);
      setFollowers(result.followers);
      toast.success(result.following ? `You are now following ${profile.displayName}.` : `You unfollowed ${profile.displayName}.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the follow.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {profile.isSelf ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" /> Edit profile
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant={following ? "outline" : "default"}
            onClick={toggleFollow}
            disabled={busy}
            className="gap-1.5"
          >
            {following ? <UserMinus className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {busy ? "Updating…" : following ? "Following" : "Follow studio"}
          </Button>
        )}
        <ShareButton
          title={`${profile.displayName} on Frani Mint`}
          text={profile.bio || `Explore ${profile.displayName}'s collections and works on Frani Mint.`}
          label="Share profile"
        />
        {following && !profile.isSelf ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-primary">
            <Check className="h-3 w-3" /> You follow this studio
          </span>
        ) : null}
      </div>
      <span className="sr-only">{followers} followers</span>
      <ProfileEditorDialog open={editOpen} onOpenChange={setEditOpen} initial={profile} />
    </>
  );
}
