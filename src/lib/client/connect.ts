"use client";

/**
 * Sphere Connect — connect a wallet that already lives in the Unicity
 * extension or in the Unicity wallet browser. The user approves permissions
 * and every signature or transfer explicitly in their wallet.
 */

import {
  autoConnect,
  detectTransport,
  hasExtension,
  isInIframe,
  type AutoConnectResult,
  type DetectedTransport,
} from "@unicitylabs/sphere-sdk/connect/browser";
import { APP_NAME, APP_URL, UCT_COIN_ID, UNICITY_NETWORK, UNICITY_NETWORK_ID } from "@/lib/shared/constants";
import { fromBaseUnits } from "@/lib/shared/money";
import type { BalanceState, SendResult } from "@/lib/client/unicity";

export interface ConnectSession {
  chainPubkey: string;
  directAddress: string;
  nametag?: string | null;
  transport: DetectedTransport;
  sessionId: string;
}

let active: AutoConnectResult | null = null;
let activeSession: ConnectSession | null = null;

const DAPP_METADATA = {
  name: APP_NAME,
  description: "Create, collect, and trade digital works with verifiable provenance on Unicity.",
  icon: `${APP_URL}/icon.svg`,
  url: APP_URL,
};

const PERMISSIONS = [
  "identity:read",
  "balance:read",
  "tokens:read",
  "transfer:request",
  "sign:request",
  "mint:request",
  "events:subscribe",
];

const TESTNET2 = { id: UNICITY_NETWORK_ID, name: UNICITY_NETWORK };

export function detectWalletTransport(): {
  available: boolean;
  transport: DetectedTransport | null;
  reason?: string;
} {
  if (hasExtension()) return { available: true, transport: "extension" };
  if (isInIframe()) return { available: true, transport: "iframe" };
  return {
    available: false,
    transport: null,
    reason:
      "No Unicity wallet was detected in this browser. Install the Unicity Wallet extension, open Frani Mint inside the Unicity browser, or create a wallet here.",
  };
}

function storeResult(result: AutoConnectResult): ConnectSession {
  const identity = result.connection.identity;
  if (!identity?.chainPubkey || !identity.directAddress) {
    throw new Error("The wallet connected, but it did not share a Unicity address.");
  }
  active = result;
  activeSession = {
    chainPubkey: identity.chainPubkey.toLowerCase(),
    directAddress: identity.directAddress,
    nametag: identity.nametag ?? null,
    transport: result.transport,
    sessionId: result.connection.sessionId,
  };
  return activeSession;
}

export async function connectExistingWallet(): Promise<ConnectSession> {
  const detected = detectWalletTransport();
  if (!detected.available) throw new Error(detected.reason || "No Unicity wallet is available.");
  try {
    const result = await autoConnect({
      dapp: DAPP_METADATA,
      network: TESTNET2,
      permissions: PERMISSIONS,
    });
    return storeResult(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/reject|denied|cancel/i.test(message)) {
      throw new Error("The wallet declined the connection request.");
    }
    throw new Error(message || "The Unicity wallet could not connect.");
  }
}

export async function resumeConnectSession(sessionId: string): Promise<ConnectSession | null> {
  const detected = detectWalletTransport();
  if (!detected.available) return null;
  try {
    const result = await autoConnect({
      dapp: DAPP_METADATA,
      network: TESTNET2,
      permissions: PERMISSIONS,
      resumeSessionId: sessionId,
      silent: true,
    });
    return storeResult(result);
  } catch {
    return null;
  }
}

export function getActiveConnectSession(): ConnectSession | null {
  return activeSession;
}

function extractSignature(raw: unknown): string | null {
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/^0x/i, "");
    return /^[0-9a-fA-F]{130}$/.test(cleaned) ? cleaned.toLowerCase() : null;
  }
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    for (const key of ["signature", "signedMessage", "sig", "result"]) {
      const value = record[key];
      if (typeof value === "string") {
        const cleaned = value.trim().replace(/^0x/i, "");
        if (/^[0-9a-fA-F]{130}$/.test(cleaned)) return cleaned.toLowerCase();
      }
    }
  }
  return null;
}

export async function signConnectMessage(message: string): Promise<string> {
  if (!active) throw new Error("Reconnect your Unicity wallet to sign this request.");
  let raw: unknown;
  try {
    raw = await active.client.intent("sign_message", { message });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/permission|denied/i.test(msg)) {
      throw new Error("Your wallet did not grant the signature permission. Reconnect and approve signing to continue.");
    }
    if (/reject|cancel|declin/i.test(msg)) throw new Error("The signature request was declined in the wallet.");
    throw new Error(msg || "The wallet could not sign that request.");
  }
  const signature = extractSignature(raw);
  if (!signature) {
    throw new Error(
      "Your wallet did not return a compatible signature. Update the Unicity wallet extension, or create a Frani Mint wallet here."
    );
  }
  return signature;
}

function parseTransferResult(raw: unknown): SendResult {
  if (typeof raw === "string" && raw.length > 0) {
    return { transferId: raw, status: "delivered", deliveryPending: false, outcome: "confirmed" };
  }
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    if (record.error) throw new Error(String(record.error));
    const transferId = String(record.id ?? record.transferId ?? record.txId ?? "");
    const status = String(record.status ?? "delivered").toLowerCase();
    if (status === "failed") throw new Error(String(record.error || "The wallet transfer failed."));
    if (!transferId && status !== "pending_confirmation") {
      throw new Error("The wallet returned an unexpected transfer response.");
    }
    return {
      transferId: transferId || `pending_${Date.now().toString(36)}`,
      status,
      deliveryPending: Boolean(record.deliveryPending),
      outcome: status === "pending_confirmation" ? "pending_confirmation" : "confirmed",
    };
  }
  throw new Error("The wallet returned an unexpected transfer response.");
}

export async function sendConnectUct(input: {
  recipient: string;
  amountBase: string;
  memo?: string;
}): Promise<SendResult> {
  if (!active) throw new Error("Reconnect your Unicity wallet to send UCT.");
  try {
    const raw = await active.client.intent("send", {
      recipient: input.recipient,
      amount: input.amountBase,
      coinId: UCT_COIN_ID,
      memo: input.memo?.slice(0, 180),
    });
    return parseTransferResult(raw);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (/reject|cancel|declin/i.test(msg)) throw new Error("The payment was declined in your wallet.");
    if (/permission|denied/i.test(msg)) throw new Error("Your wallet did not grant transfer permission. Reconnect and approve transfers.");
    throw new Error(msg || "The wallet could not complete the UCT transfer.");
  }
}

export async function mintConnectTestUct(amountWhole = 100): Promise<string> {
  if (!active) throw new Error("Reconnect your Unicity wallet to use the testnet faucet.");
  try {
    const raw = await active.client.intent("mint", {
      coinId: UCT_COIN_ID,
      amount: (BigInt(amountWhole) * 10n ** 18n).toString(),
    });
    if (raw && typeof raw === "object") {
      const record = raw as Record<string, unknown>;
      if (record.error) throw new Error(String(record.error));
      return String(record.tokenId ?? record.id ?? "");
    }
    return typeof raw === "string" ? raw : "";
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(msg || "Your wallet does not support testnet UCT minting.");
  }
}

export async function readConnectBalance(): Promise<BalanceState> {
  if (!active) return { confirmed: "0", pending: "0", total: "0", status: "unknown" };
  try {
    const raw = await active.client.query<unknown>("sphere_getBalance", { coinId: UCT_COIN_ID });
    const assets = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];
    const row = assets.find((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const record = entry as Record<string, unknown>;
      return String(record.coinId ?? "").toLowerCase() === UCT_COIN_ID || String(record.symbol ?? "").toUpperCase() === "UCT";
    }) as Record<string, unknown> | undefined;
    if (!row) return { confirmed: "0", pending: "0", total: "0", status: "ok" };
    const confirmed = BigInt(String(row.confirmedAmount ?? "0"));
    const pending = BigInt(String(row.unconfirmedAmount ?? "0")) + BigInt(String(row.transferringAmount ?? "0"));
    return {
      confirmed: fromBaseUnits(confirmed),
      pending: fromBaseUnits(pending),
      total: fromBaseUnits(confirmed + pending),
      status: "ok",
    };
  } catch {
    return { confirmed: "0", pending: "0", total: "0", status: "unknown" };
  }
}

export async function disconnectConnect(): Promise<void> {
  try {
    await active?.disconnect?.();
  } catch {
    /* best effort */
  }
  active = null;
  activeSession = null;
}

export { detectTransport };
