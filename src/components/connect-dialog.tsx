"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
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
import { RecoveryPhraseGrid } from "@/components/recovery-phrase";
import { useWallet } from "@/components/providers/wallet-provider";
import { detectWalletTransport } from "@/lib/client/connect";
import { isValidRecoveryPhrase } from "@/lib/client/unicity";
import { cn } from "@/lib/utils";

type Mode = "choose" | "create" | "import" | "unlock" | "backup";

export function ConnectDialog() {
  const {
    wallet,
    account,
    connectOpen,
    connectIntent,
    closeConnect,
    createWallet,
    importWallet,
    connectExisting,
    unlockWallet,
    disconnectWallet,
    confirmBackup,
  } = useWallet();
  const [mode, setMode] = useState<Mode>("choose");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mnemonic, setMnemonic] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [backupPhrase, setBackupPhrase] = useState("");
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [confirmForget, setConfirmForget] = useState(false);
  const [forgetting, setForgetting] = useState(false);
  const [transport, setTransport] = useState<{ available: boolean; reason?: string } | null>(null);

  useEffect(() => {
    if (!connectOpen) return;
    setError("");
    setBusy(false);
    setPassword("");
    setConfirmPassword("");
    setAcknowledged(false);
    setSavedConfirmed(false);
    setConfirmForget(false);
    setShowPassword(false);
    setMode(connectIntent);
    setTransport(detectWalletTransport());
    // Only reset when the dialog opens or a specific mode is requested. Wallet
    // state changes during creation must not dismiss the one-time backup step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectOpen, connectIntent]);

  function handleOpenChange(open: boolean) {
    if (busy) return;
    if (!open) {
      closeConnect();
      setBackupPhrase("");
      setMnemonic("");
    }
  }

  function friendlyError(err: unknown): string {
    const message = err instanceof Error ? err.message : "The request could not be completed.";
    if (/user rejected|declined|cancel/i.test(message)) return "The wallet request was declined. You can try again whenever you are ready.";
    return message;
  }

  async function handleCreate() {
    setError("");
    if (password.length < 8) {
      setError("Use a wallet password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    if (!acknowledged) {
      setError("Please confirm that you understand how self-custody works before creating a wallet.");
      return;
    }
    setBusy(true);
    try {
      const result = await createWallet(password);
      setBackupPhrase(result.mnemonic);
      setMode("backup");
      setPassword("");
      setConfirmPassword("");
      setSavedConfirmed(false);
      toast.success("Wallet created. Save your recovery phrase before continuing.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleImport() {
    setError("");
    if (!isValidRecoveryPhrase(mnemonic)) {
      setError("That recovery phrase is not valid. Check the spelling and order of every word.");
      return;
    }
    if (password.length < 8) {
      setError("Use a wallet password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await importWallet(mnemonic, password);
      closeConnect();
      setMnemonic("");
      toast.success(
        result.account.onboarded
          ? "Wallet restored and signed in."
          : "Wallet restored. Complete your profile to start creating."
      );
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlock() {
    setError("");
    if (!password) {
      setError("Enter your wallet password to unlock this device.");
      return;
    }
    setBusy(true);
    try {
      await unlockWallet(password);
      closeConnect();
      setPassword("");
      setConfirmForget(false);
      toast.success("Wallet unlocked.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConnectExisting() {
    setError("");
    setBusy(true);
    try {
      const result = await connectExisting();
      closeConnect();
      toast.success(
        result.account.onboarded
          ? "Unicity wallet connected."
          : "Unicity wallet connected. Complete your profile to start creating."
      );
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  function handleConfirmBackup() {
    if (!savedConfirmed) return;
    confirmBackup();
    closeConnect();
    setBackupPhrase("");
    toast.success("Recovery phrase confirmed. Your wallet is ready.");
  }

  const hasConnectWallet = wallet?.kind === "connect";
  const wordCount = mnemonic.trim() ? mnemonic.trim().split(/\s+/).length : 0;

  return (
    <Dialog open={connectOpen} onOpenChange={handleOpenChange}>
      <DialogContent className={cn(mode === "backup" ? "max-w-xl" : "max-w-md")}>
        {mode === "choose" ? (
          <>
            <DialogHeader>
              <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              <DialogTitle>Connect to Frani Mint</DialogTitle>
              <DialogDescription>
                Sign in with a Unicity wallet to create collections, collect signed works, and settle purchases in UCT.
                Your keys remain in your own custody at every step.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              {hasConnectWallet ? (
                <>
                  <Button className="h-12 w-full justify-start rounded-2xl" onClick={handleConnectExisting} disabled={busy}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />}
                    {busy ? "Reconnecting your wallet…" : "Reconnect your Unicity wallet"}
                  </Button>
                  {transport && !transport.available ? (
                    <p className="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      {transport.reason}
                    </p>
                  ) : null}
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    This browser is linked to a Unicity wallet connection. Reconnect to continue where you left off.
                    To use a different wallet, remove this saved connection first.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await disconnectWallet();
                        closeConnect();
                        toast.success("Saved wallet connection removed.");
                      } catch (err) {
                        setError(friendlyError(err));
                      } finally {
                        setBusy(false);
                      }
                    }}
                    disabled={busy}
                    className="mx-auto block text-[11.5px] text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                  >
                    Remove saved connection
                  </button>
                </>
              ) : (
                <>
                  <Button className="h-12 w-full justify-start rounded-2xl" onClick={handleConnectExisting} disabled={busy}>
                    <Wallet className="h-4 w-4" /> Connect existing Unicity wallet
                  </Button>
                  {transport && !transport.available ? (
                    <p className="rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                      {transport.reason}
                    </p>
                  ) : null}

                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-border/70" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-card px-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                        or use a browser wallet
                      </span>
                    </div>
                  </div>

                  <Button variant="outline" className="h-12 w-full justify-start rounded-2xl" onClick={() => setMode("create")} disabled={busy}>
                    <Plus className="h-4 w-4" /> Create a new wallet
                  </Button>
                  <Button variant="outline" className="h-12 w-full justify-start rounded-2xl" onClick={() => setMode("import")} disabled={busy}>
                    <KeyRound className="h-4 w-4" /> Import a recovery phrase
                  </Button>
                </>
              )}
            </div>

            {error ? <ErrorNote message={error} /> : null}

            <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary/80" />
              <span>
                Frani Mint never receives your recovery phrase or private key. Checkout transfers are signed locally
                and settled directly in UCT on Unicity testnet2.
              </span>
            </div>
          </>
        ) : null}

        {mode === "create" ? (
          <>
            <ModeHeader
              icon={<Plus className="h-4 w-4" />}
              title="Create a wallet"
              description="A fresh Unicity wallet is generated on this device. You will choose a password to encrypt it, then record the recovery phrase once."
              onBack={() => { setMode("choose"); setError(""); setPassword(""); setConfirmPassword(""); }}
            />
            <div className="space-y-4">
              <PasswordFields
                password={password}
                confirmPassword={confirmPassword}
                showPassword={showPassword}
                onPassword={setPassword}
                onConfirm={setConfirmPassword}
                onToggleShow={() => setShowPassword((v) => !v)}
                disabled={busy}
                confirm
              />
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs leading-relaxed text-muted-foreground">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
                />
                <span>
                  I understand that Frani Mint is self-custodial. If I lose both my password and my recovery phrase,
                  nobody can restore access to this wallet or its collectibles.
                </span>
              </label>
              {error ? <ErrorNote message={error} /> : null}
              <Button className="h-12 w-full rounded-2xl" onClick={handleCreate} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Generating your wallet…" : "Generate wallet"}
              </Button>
            </div>
          </>
        ) : null}

        {mode === "import" ? (
          <>
            <ModeHeader
              icon={<KeyRound className="h-4 w-4" />}
              title="Import a recovery phrase"
              description="Restore an existing Unicity wallet into this browser. Enter the 12 or 24 words exactly as they were recorded, then choose a password for this device."
              onBack={() => { setMode("choose"); setError(""); setMnemonic(""); setPassword(""); setConfirmPassword(""); }}
            />
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="import-mnemonic">Recovery phrase</Label>
                  <span className="text-[11px] text-muted-foreground">
                    {wordCount ? `${wordCount} word${wordCount === 1 ? "" : "s"}` : "12 or 24 words"}
                  </span>
                </div>
                <Textarea
                  id="import-mnemonic"
                  placeholder="Enter each word in order, separated by spaces."
                  value={mnemonic}
                  onChange={(e) => setMnemonic(e.target.value)}
                  className="min-h-[104px] font-mono text-[13px] leading-relaxed"
                  disabled={busy}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <PasswordFields
                password={password}
                confirmPassword={confirmPassword}
                showPassword={showPassword}
                onPassword={setPassword}
                onConfirm={setConfirmPassword}
                onToggleShow={() => setShowPassword((v) => !v)}
                disabled={busy}
                confirm
              />
              {error ? <ErrorNote message={error} /> : null}
              <Button className="h-12 w-full rounded-2xl" onClick={handleImport} disabled={busy || !mnemonic.trim()}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Restoring your wallet…" : "Import wallet"}
              </Button>
            </div>
          </>
        ) : null}

        {mode === "unlock" ? (
          <>
            <ModeHeader
              icon={<KeyRound className="h-4 w-4" />}
              title="Unlock your wallet"
              description="Enter the password you chose for this device. Unlocking decrypts the local wallet record and reconnects to Unicity testnet2."
            />
            <div className="space-y-4">
              <PasswordFields
                password={password}
                showPassword={showPassword}
                onPassword={setPassword}
                onToggleShow={() => setShowPassword((v) => !v)}
                disabled={busy}
              />
              {account ? (
                <p className="rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
                  Signed in as <span className="text-foreground">{account.displayName}</span> · @{account.handle}
                </p>
              ) : null}
              {error ? <ErrorNote message={error} /> : null}
              <Button className="h-12 w-full rounded-2xl" onClick={handleUnlock} disabled={busy || !password}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {busy ? "Unlocking…" : "Unlock wallet"}
              </Button>
              {!confirmForget ? (
                <button
                  type="button"
                  onClick={() => setConfirmForget(true)}
                  disabled={busy}
                  className="mx-auto block text-[11.5px] text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                >
                  Forgotten your password? Remove the saved wallet from this browser
                </button>
              ) : (
                <div className="rounded-xl border border-destructive/30 bg-destructive/[0.06] p-3.5 text-left">
                  <p className="text-xs leading-relaxed text-red-100/90">
                    Removing the saved wallet deletes its encrypted local record. Your collectibles and wallet remain on
                    Unicity and can be restored with your recovery phrase. Make sure you have that phrase before
                    continuing.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmForget(false)} disabled={forgetting}>
                      Keep wallet
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={forgetting}
                      onClick={async () => {
                        setForgetting(true);
                        try {
                          await disconnectWallet();
                          closeConnect();
                          toast.success("Saved wallet removed. Import your recovery phrase to restore it.");
                        } catch (err) {
                          setError(friendlyError(err));
                        } finally {
                          setForgetting(false);
                        }
                      }}
                    >
                      {forgetting ? "Removing…" : "Remove wallet"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}

        {mode === "backup" ? (
          <>
            <DialogHeader>
              <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
                <KeyRound className="h-5 w-5" />
              </div>
              <DialogTitle>Save your recovery phrase</DialogTitle>
              <DialogDescription>
                These twelve words are the master key to your wallet. Write them down on paper and store them
                somewhere private. Write the words down now; you can reveal them again later from the wallet menu, but they are never sent to Frani Mint.
              </DialogDescription>
            </DialogHeader>
            <RecoveryPhraseGrid phrase={backupPhrase} address={wallet?.directAddress} />
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-3 text-xs leading-relaxed text-amber-100/90">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Anyone who has these words controls this wallet and its collectibles. Frani Mint support will never
                ask you to share them.
              </span>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs leading-relaxed text-muted-foreground">
              <input
                type="checkbox"
                checked={savedConfirmed}
                onChange={(e) => setSavedConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
              />
              <span>I have written down all twelve words and stored them safely offline.</span>
            </label>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="ghost"
                onClick={() => {
                  closeConnect();
                  setBackupPhrase("");
                  toast.info("You can back up your recovery phrase at any time from the wallet menu.");
                }}
              >
                Back up later
              </Button>
              <Button onClick={handleConfirmBackup} disabled={!savedConfirmed} className="gap-2">
                <ShieldCheck className="h-4 w-4" /> I saved my recovery phrase
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ModeHeader({
  icon,
  title,
  description,
  onBack,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onBack?: () => void;
}) {
  return (
    <DialogHeader>
      <div className="mb-1 flex items-center gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Go back"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        ) : null}
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
          {icon}
        </div>
      </div>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
    </DialogHeader>
  );
}

function PasswordFields({
  password,
  confirmPassword,
  showPassword,
  onPassword,
  onConfirm,
  onToggleShow,
  disabled,
  confirm = false,
}: {
  password: string;
  confirmPassword?: string;
  showPassword: boolean;
  onPassword: (value: string) => void;
  onConfirm?: (value: string) => void;
  onToggleShow: () => void;
  disabled?: boolean;
  confirm?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="wallet-password">Wallet password</Label>
        <div className="relative">
          <Input
            id="wallet-password"
            type={showPassword ? "text" : "password"}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            disabled={disabled}
            autoComplete="new-password"
            className="pr-11"
          />
          <button
            type="button"
            onClick={onToggleShow}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {confirm ? (
        <div className="space-y-2">
          <Label htmlFor="wallet-password-confirm">Confirm password</Label>
          <Input
            id="wallet-password-confirm"
            type={showPassword ? "text" : "password"}
            placeholder="Repeat your password"
            value={confirmPassword ?? ""}
            onChange={(e) => onConfirm?.(e.target.value)}
            disabled={disabled}
            autoComplete="new-password"
          />
        </div>
      ) : null}
      <p className="text-[11.5px] leading-relaxed text-muted-foreground">
        This password encrypts the wallet on this device. It is separate from your recovery phrase and is never sent
        to our servers.
      </p>
    </div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-3 text-xs leading-relaxed text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
