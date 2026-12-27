"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { CollectionCard } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { useWallet } from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { ShareButton } from "@/components/share-button";
import { CollectionEditorDialog } from "@/components/collection-editor-dialog";
import { cn } from "@/lib/utils";

export function CollectionActions({
  collection,
  initialFollowing,
  isOwner,
}: {
  collection: CollectionCard;
  initialFollowing: boolean;
  isOwner: boolean;
}) {
  const router = useRouter();
  const { account, wallet, ensureAuth, openConnect } = useWallet();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const isSelfCreator = account?.chainPubkey === collection.creatorPubkey;

  async function toggleFollow() {
    if (!wallet || wallet.status !== "connected") {
      openConnect();
      return;
    }
    setBusy(true);
    try {
      await ensureAuth();
      const result = await apiFetch<{ following: boolean; followers: number }>(
        `/api/accounts/${collection.creatorHandle}/follow`,
        { method: "POST" }
      );
      setFollowing(result.following);
      toast.success(result.following ? `Following ${collection.creatorName}.` : `Unfollowed ${collection.creatorName}.`);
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
        {!isSelfCreator && collection.creatorHandle ? (
          <Button
            type="button"
            variant={following ? "outline" : "default"}
            size="sm"
            onClick={toggleFollow}
            disabled={busy}
            className="gap-1.5"
          >
            {following ? <UserMinus className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {busy ? "Updating…" : following ? "Following" : "Follow creator"}
          </Button>
        ) : null}
        <ShareButton
          title={`${collection.name} on Frani Mint`}
          text={collection.description}
          label="Share collection"
        />
        {isOwner ? (
          <Button type="button" variant="outline" size="sm" onClick={() => setEditOpen(true)} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" /> Edit collection
          </Button>
        ) : null}
      </div>
      <CollectionEditorDialog open={editOpen} onOpenChange={setEditOpen} collection={collection} />
    </>
  );
}

export function FollowerLink({
  following,
  creatorHandle,
}: {
  following: boolean;
  creatorHandle: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs", following ? "text-primary" : "text-muted-foreground")}>
      {following ? <UserPlus className="h-3 w-3" /> : null} @{creatorHandle}
    </span>
  );
}
