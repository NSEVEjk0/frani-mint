"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Eye, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RecoveryPhraseGrid } from "@/components/recovery-phrase";
import { useWallet } from "@/components/providers/wallet-provider";

export function RevealPhraseDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { wallet, revealRecoveryPhrase, confirmBackup } = useWallet();
  const [phrase, setPhrase] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!open) {
      setPhrase("");
      setError("");
      setConfirmed(false);
      setLoading(false);
    }
  }, [open]);

  async function handleReveal() {
    setLoading(true);
    setError("");
    try {
      const value = await revealRecoveryPhrase();
      setPhrase(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The recovery phrase could not be read.");
    } finally {
      setLoading(false);
    }
  }

  function handleConfirm() {
    confirmBackup();
    toast.success("Recovery phrase confirmed.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={phrase ? "max-w-xl" : "max-w-md"}>
        <DialogHeader>
          <DialogTitle>Wallet recovery phrase</DialogTitle>
          <DialogDescription>
            Your recovery phrase restores this wallet if the browser data is ever cleared or you move to a new device.
            Treat it like the key to a safe: anyone who reads it can control your wallet.
          </DialogDescription>
        </DialogHeader>

        {!phrase ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-3 text-xs leading-relaxed text-amber-100/90">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Make sure nobody can see your screen before revealing the words. Never photograph them, paste them into
                chat, or share them with anyone who contacts you about your account.
              </span>
            </div>
            {error ? (
              <p role="alert" className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs text-red-200">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
              <Button onClick={handleReveal} disabled={loading} className="gap-2">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                {loading ? "Reading wallet…" : "Reveal recovery phrase"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <RecoveryPhraseGrid phrase={phrase} address={wallet?.directAddress} />
            {!wallet?.backupConfirmed ? (
              <>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs leading-relaxed text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
                  />
                  <span>I have written down these words and stored them somewhere private.</span>
                </label>
                <div className="flex justify-end">
                  <Button onClick={handleConfirm} disabled={!confirmed} className="gap-2">
                    <ShieldCheck className="h-4 w-4" /> Confirm backup
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex justify-end">
                <Button onClick={() => onOpenChange(false)}>Close</Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
