"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountPublic } from "@/lib/shared/types";
import {
  ApiClientError,
  authenticateWallet,
  fetchSession,
  logoutRequest,
} from "@/lib/client/api";
import {
  connectExistingWallet,
  disconnectConnect,
  mintConnectTestUct,
  readConnectBalance,
  resumeConnectSession,
  sendConnectUct,
  signConnectMessage,
} from "@/lib/client/connect";
import {
  clearLocalWalletStorage,
  createLocalWallet,
  getRecoveryPhrase,
  importLocalWallet,
  lockLocalWallet,
  mintLocalTestUct,
  readLocalBalance,
  sendLocalUct,
  signLocalMessage,
  unlockLocalWallet,
  type BalanceState,
  type LocalIdentity,
  type SendResult,
} from "@/lib/client/unicity";

const META_KEY = "fm:wallet:v1";

export type WalletKind = "local" | "connect";
export type WalletStatus = "connected" | "locked" | "needs_reconnect";
export type ConnectIntent = "choose" | "create" | "import" | "unlock";

interface StoredMeta extends LocalIdentity {
  kind: WalletKind;
  backupConfirmed: boolean;
  sessionId?: string;
  transport?: string;
  createdAt: string;
}

export interface WalletState extends StoredMeta {
  status: WalletStatus;
  balance: BalanceState | null;
}

interface WalletContextValue {
  wallet: WalletState | null;
  account: AccountPublic | null;
  ready: boolean;
  connectOpen: boolean;
  connectIntent: ConnectIntent;
  openConnect: (intent?: ConnectIntent) => void;
  closeConnect: () => void;
  createWallet: (password: string) => Promise<{ mnemonic: string; account: AccountPublic }>;
  importWallet: (mnemonic: string, password: string) => Promise<{ account: AccountPublic }>;
  connectExisting: () => Promise<{ account: AccountPublic }>;
  unlockWallet: (password: string) => Promise<{ account: AccountPublic }>;
  lockWallet: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  refreshBalance: () => Promise<BalanceState | null>;
  signMessage: (message: string) => Promise<string>;
  ensureAuth: () => Promise<AccountPublic>;
  sendUctBase: (input: { recipient: string; amountBase: string; memo?: string }) => Promise<SendResult>;
  mintTestUct: () => Promise<void>;
  revealRecoveryPhrase: () => Promise<string>;
  confirmBackup: () => void;
  setAccount: (account: AccountPublic | null) => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

function readStoredMeta(): StoredMeta | null {
  try {
    const raw = window.localStorage.getItem(META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredMeta>;
    if (parsed.kind !== "local" && parsed.kind !== "connect") return null;
    if (!parsed.chainPubkey || !parsed.directAddress) return null;
    return {
      kind: parsed.kind,
      chainPubkey: String(parsed.chainPubkey).toLowerCase(),
      directAddress: String(parsed.directAddress),
      nametag: parsed.nametag ?? null,
      backupConfirmed: Boolean(parsed.backupConfirmed),
      sessionId: parsed.sessionId,
      transport: parsed.transport,
      createdAt: parsed.createdAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeStoredMeta(meta: StoredMeta): void {
  try {
    window.localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* storage unavailable */
  }
}

function clearStoredMeta(): void {
  try {
    window.localStorage.removeItem(META_KEY);
  } catch {
    /* ignore */
  }
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [account, setAccountState] = useState<AccountPublic | null>(null);
  const [ready, setReady] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectIntent, setConnectIntent] = useState<ConnectIntent>("choose");
  const walletRef = useRef<WalletState | null>(null);

  useEffect(() => {
    walletRef.current = wallet;
  }, [wallet]);

  const setAccount = useCallback((next: AccountPublic | null) => {
    setAccountState(next);
  }, []);

  const applyWallet = useCallback((next: WalletState | null) => {
    walletRef.current = next;
    setWallet(next);
  }, []);

  const authenticateLocal = useCallback(async (meta: StoredMeta): Promise<AccountPublic> => {
    const verified = await authenticateWallet({
      chainPubkey: meta.chainPubkey,
      directAddress: meta.directAddress,
      nametag: meta.nametag,
      sign: signLocalMessage,
    });
    setAccountState(verified.account);
    router.refresh();
    return verified.account;
  }, [router]);

  const authenticateConnect = useCallback(async (meta: StoredMeta): Promise<AccountPublic> => {
    const verified = await authenticateWallet({
      chainPubkey: meta.chainPubkey,
      directAddress: meta.directAddress,
      nametag: meta.nametag,
      sign: signConnectMessage,
    });
    setAccountState(verified.account);
    router.refresh();
    return verified.account;
  }, [router]);

  const refreshBalanceFor = useCallback(async (kind: WalletKind): Promise<BalanceState | null> => {
    try {
      const balance = kind === "local" ? await readLocalBalance() : await readConnectBalance();
      const current = walletRef.current;
      if (current && current.kind === kind && current.status === "connected") {
        const next = { ...current, balance };
        applyWallet(next);
      }
      return balance;
    } catch {
      return null;
    }
  }, [applyWallet]);

  const refreshBalance = useCallback(async (): Promise<BalanceState | null> => {
    const current = walletRef.current;
    if (!current || current.status !== "connected") return null;
    return refreshBalanceFor(current.kind);
  }, [refreshBalanceFor]);

  const scheduleBalanceRefresh = useCallback((kind: WalletKind) => {
    for (const delay of [2200, 7000, 15000, 30000]) {
      window.setTimeout(() => {
        void refreshBalanceFor(kind);
      }, delay);
    }
  }, [refreshBalanceFor]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const meta = readStoredMeta();
      const session = await fetchSession();
      if (cancelled) return;
      if (meta) {
        if (session.account && session.account.chainPubkey !== meta.chainPubkey) {
          await logoutRequest();
          if (cancelled) return;
          setAccountState(null);
        } else {
          setAccountState(session.account);
        }
        const initialStatus: WalletStatus = meta.kind === "local" ? "locked" : "needs_reconnect";
        applyWallet({ ...meta, status: initialStatus, balance: null });
        if (meta.kind === "connect" && meta.sessionId) {
          const resumed = await resumeConnectSession(meta.sessionId);
          if (cancelled) return;
          if (resumed) {
            const nextMeta: StoredMeta = {
              ...meta,
              directAddress: resumed.directAddress,
              nametag: resumed.nametag ?? meta.nametag,
              sessionId: resumed.sessionId,
              transport: resumed.transport,
            };
            writeStoredMeta(nextMeta);
            applyWallet({ ...nextMeta, status: "connected", balance: null });
            scheduleBalanceRefresh("connect");
          }
        }
      } else if (session.account) {
        setAccountState(session.account);
      }
      if (!cancelled) setReady(true);
    })().catch(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [applyWallet, refreshBalanceFor, scheduleBalanceRefresh]);

  const openConnect = useCallback((intent: ConnectIntent = "choose") => {
    const current = walletRef.current;
    if (current?.kind === "local" && current.status === "locked" && intent === "choose") {
      setConnectIntent("unlock");
    } else {
      setConnectIntent(intent);
    }
    setConnectOpen(true);
  }, []);

  const closeConnect = useCallback(() => setConnectOpen(false), []);

  const createWallet = useCallback(async (password: string) => {
    if (readStoredMeta()) {
      throw new Error("This browser already holds a wallet. Disconnect it before creating another.");
    }
    const { identity, mnemonic } = await createLocalWallet(password);
    const meta: StoredMeta = {
      kind: "local",
      ...identity,
      backupConfirmed: false,
      createdAt: new Date().toISOString(),
    };
    writeStoredMeta(meta);
    applyWallet({ ...meta, status: "connected", balance: null });
    const authAccount = await authenticateLocal(meta);
    scheduleBalanceRefresh("local");
    return { mnemonic, account: authAccount };
  }, [applyWallet, authenticateLocal, refreshBalanceFor]);

  const importWallet = useCallback(async (mnemonic: string, password: string) => {
    if (readStoredMeta()) {
      throw new Error("This browser already holds a wallet. Disconnect it before importing another.");
    }
    const identity = await importLocalWallet(mnemonic, password);
    const meta: StoredMeta = {
      kind: "local",
      ...identity,
      backupConfirmed: true,
      createdAt: new Date().toISOString(),
    };
    writeStoredMeta(meta);
    applyWallet({ ...meta, status: "connected", balance: null });
    const authAccount = await authenticateLocal(meta);
    scheduleBalanceRefresh("local");
    return { account: authAccount };
  }, [applyWallet, authenticateLocal, refreshBalanceFor]);

  const connectExisting = useCallback(async () => {
    const existing = readStoredMeta();
    if (existing && existing.kind === "local") {
      throw new Error("This browser already holds a Frani Mint wallet. Disconnect it before connecting a different wallet.");
    }
    if (existing && existing.kind === "connect") {
      await disconnectConnect();
    }
    const session = await connectExistingWallet();
    const meta: StoredMeta = {
      kind: "connect",
      chainPubkey: session.chainPubkey,
      directAddress: session.directAddress,
      nametag: session.nametag ?? null,
      backupConfirmed: true,
      sessionId: session.sessionId,
      transport: session.transport,
      createdAt: new Date().toISOString(),
    };
    writeStoredMeta(meta);
    applyWallet({ ...meta, status: "connected", balance: null });
    try {
      const authAccount = await authenticateConnect(meta);
      scheduleBalanceRefresh("connect");
      return { account: authAccount };
    } catch (error) {
      await disconnectConnect();
      clearStoredMeta();
      applyWallet(null);
      throw error;
    }
  }, [applyWallet, authenticateConnect, refreshBalanceFor]);

  const unlockWallet = useCallback(async (password: string) => {
    const meta = readStoredMeta();
    if (!meta || meta.kind !== "local") {
      throw new Error("No saved Frani Mint wallet was found on this device.");
    }
    const identity = await unlockLocalWallet(password);
    const next: StoredMeta = {
      ...meta,
      chainPubkey: identity.chainPubkey,
      directAddress: identity.directAddress,
      nametag: identity.nametag ?? meta.nametag,
    };
    writeStoredMeta(next);
    applyWallet({ ...next, status: "connected", balance: null });
    const authAccount = await authenticateLocal(next);
    scheduleBalanceRefresh("local");
    return { account: authAccount };
  }, [applyWallet, authenticateLocal, refreshBalanceFor]);

  const lockWallet = useCallback(async () => {
    const current = walletRef.current;
    if (!current || current.kind !== "local") return;
    await logoutRequest();
    await lockLocalWallet();
    setAccountState(null);
    applyWallet({ ...current, status: "locked", balance: null });
    router.refresh();
  }, [applyWallet, router]);

  const disconnectWallet = useCallback(async () => {
    const current = walletRef.current;
    await logoutRequest();
    if (current?.kind === "local") {
      await lockLocalWallet();
      await clearLocalWalletStorage();
    } else if (current?.kind === "connect") {
      await disconnectConnect();
    }
    clearStoredMeta();
    applyWallet(null);
    setAccountState(null);
    setConnectOpen(false);
    router.refresh();
  }, [applyWallet, router]);

  const signMessage = useCallback(async (message: string): Promise<string> => {
    const current = walletRef.current;
    if (!current || current.status !== "connected") {
      throw new Error("Unlock your wallet to sign this request.");
    }
    if (current.kind === "local") return signLocalMessage(message);
    return signConnectMessage(message);
  }, []);

  const ensureAuth = useCallback(async (): Promise<AccountPublic> => {
    const current = walletRef.current;
    if (!current || current.status !== "connected") {
      throw new Error("Unlock your wallet to continue.");
    }
    const session = await fetchSession();
    if (session.account && session.account.chainPubkey === current.chainPubkey) {
      setAccountState(session.account);
      return session.account;
    }
    if (current.kind === "local") return authenticateLocal(current);
    return authenticateConnect(current);
  }, [authenticateConnect, authenticateLocal]);

  const sendUctBase = useCallback(async (input: { recipient: string; amountBase: string; memo?: string }) => {
    const current = walletRef.current;
    if (!current || current.status !== "connected") throw new Error("Unlock your wallet to send UCT.");
    const result =
      current.kind === "local"
        ? await sendLocalUct(input)
        : await sendConnectUct(input);
    scheduleBalanceRefresh(current.kind);
    return result;
  }, [scheduleBalanceRefresh]);

  const mintTestUct = useCallback(async () => {
    const current = walletRef.current;
    if (!current || current.status !== "connected") throw new Error("Unlock your wallet to use the testnet faucet.");
    if (current.kind === "local") {
      await mintLocalTestUct(100);
    } else {
      await mintConnectTestUct(100);
    }
    scheduleBalanceRefresh(current.kind);
  }, [scheduleBalanceRefresh]);

  const revealRecoveryPhrase = useCallback(async () => {
    const current = walletRef.current;
    if (!current || current.kind !== "local" || current.status !== "connected") {
      throw new Error("Recovery phrases are available only for a local Frani Mint wallet while it is unlocked.");
    }
    return getRecoveryPhrase();
  }, []);

  const confirmBackup = useCallback(() => {
    const current = walletRef.current;
    if (!current) return;
    const nextMeta: StoredMeta = {
      kind: current.kind,
      chainPubkey: current.chainPubkey,
      directAddress: current.directAddress,
      nametag: current.nametag,
      backupConfirmed: true,
      sessionId: current.sessionId,
      transport: current.transport,
      createdAt: current.createdAt,
    };
    writeStoredMeta(nextMeta);
    applyWallet({ ...current, backupConfirmed: true });
  }, [applyWallet]);

  const value = useMemo<WalletContextValue>(() => ({
    wallet,
    account,
    ready,
    connectOpen,
    connectIntent,
    openConnect,
    closeConnect,
    createWallet,
    importWallet,
    connectExisting,
    unlockWallet,
    lockWallet,
    disconnectWallet,
    refreshBalance,
    signMessage,
    ensureAuth,
    sendUctBase,
    mintTestUct,
    revealRecoveryPhrase,
    confirmBackup,
    setAccount,
  }), [
    wallet,
    account,
    ready,
    connectOpen,
    connectIntent,
    openConnect,
    closeConnect,
    createWallet,
    importWallet,
    connectExisting,
    unlockWallet,
    lockWallet,
    disconnectWallet,
    refreshBalance,
    signMessage,
    ensureAuth,
    sendUctBase,
    mintTestUct,
    revealRecoveryPhrase,
    confirmBackup,
    setAccount,
  ]);

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletContextValue {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider.");
  return context;
}

export { ApiClientError };
