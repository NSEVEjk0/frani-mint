"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/components/providers/wallet-provider";
import { ProfileEditorDialog } from "@/components/profile-editor-dialog";

/**
 * Opens the profile editor once for a freshly created account. The prompt is
 * dismissible and can be reopened later from the creator page.
 */
export function OnboardingGate() {
  const { account, wallet, ready, connectOpen } = useWallet();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ready || !account || !wallet || wallet.status !== "connected" || connectOpen || !wallet.backupConfirmed) {
      setOpen(false);
      return;
    }
    if (account.onboarded) {
      setOpen(false);
      return;
    }
    try {
      const skipped = window.sessionStorage.getItem(`fm:onboard-skip:${account.chainPubkey}`);
      if (skipped) return;
    } catch {
      /* ignore */
    }
    setOpen(true);
  }, [ready, account, wallet, connectOpen]);

  if (!account) return null;

  return (
    <ProfileEditorDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          try {
            window.sessionStorage.setItem(`fm:onboard-skip:${account.chainPubkey}`, "1");
          } catch {
            /* ignore */
          }
        }
        setOpen(next);
      }}
      mode="onboarding"
      initial={account}
    />
  );
}
