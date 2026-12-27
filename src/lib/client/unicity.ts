"use client";

/**
 * Browser-side Unicity wallet operations.
 *
 * Keys are derived and kept in the browser. The Sphere SDK encrypts its local
 * wallet record with the user's password; this module never sends a mnemonic
 * or private key to the server.
 */

import {
  Sphere,
  TokenRegistry,
  deriveAddressInfo,
  generateMnemonic,
  getCoinIdBySymbol,
  getPublicKey,
  identityFromMnemonicSync,
  sha256,
  validateMnemonic,
} from "@unicitylabs/sphere-sdk";
import { createBrowserProviders, createWalletApiProviders } from "@unicitylabs/sphere-sdk/impl/browser";
import type { SphereError } from "@unicitylabs/sphere-sdk";
import {
  ORACLE_API_KEY,
  UCT_COIN_ID,
  UNICITY_NETWORK,
  WALLET_API_URL,
} from "@/lib/shared/constants";
import { fromBaseUnits } from "@/lib/shared/money";

export interface LocalIdentity {
  chainPubkey: string;
  directAddress: string;
  nametag?: string | null;
}

export interface BalanceState {
  confirmed: string;
  pending: string;
  total: string;
  status: "ok" | "unknown";
}

export interface SendResult {
  transferId: string;
  status: string;
  deliveryPending: boolean;
  outcome: "confirmed" | "pending_confirmation";
}

const BASE_PATH = "m/44'/0'/0'";
const UNICITY_TOKEN_TYPE_HEX =
  "f8aa13834268d29355ff12183066f0cb902003629bbc5eb9ef0efbe397867509";

let sphere: Sphere | null = null;

function requireBrowser(): void {
  if (typeof window === "undefined") throw new Error("Wallet operations are only available in the browser.");
}

export function getOrCreateDeviceId(): string {
  requireBrowser();
  const key = "fm:device-id:v1";
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `fm-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem(key, id);
    return id;
  } catch {
    return "frani-mint-browser";
  }
}

export function buildProviders() {
  const base = createBrowserProviders({
    network: UNICITY_NETWORK,
    oracle: { apiKey: ORACLE_API_KEY },
  });
  return createWalletApiProviders(base, {
    network: UNICITY_NETWORK,
    baseUrl: WALLET_API_URL,
    deviceId: getOrCreateDeviceId(),
  });
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/i, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Bytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
    return new Uint8Array(digest);
  }
  return hexToBytes(sha256(bytesToHex(bytes), "hex"));
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/**
 * Derive the L3 DIRECT address for a signing key. Unicity builds this address
 * from a pre-hashed public key and a CBOR predicate; this mirrors that
 * construction exactly so the browser receives certified UCT transfers at the
 * same address the Sphere SDK uses internally.
 */
export async function deriveDirectAddressFromPrivateKey(privateKeyHex: string): Promise<string> {
  const prehashedPubkey = getPublicKey(sha256(privateKeyHex, "hex"));
  const tokenType = hexToBytes(UNICITY_TOKEN_TYPE_HEX);
  const tokenTypeCbor = concatBytes(new Uint8Array([0x58, 0x20]), tokenType);
  const algorithm = new TextEncoder().encode("secp256k1");
  const pubkey = hexToBytes(prehashedPubkey);
  const reference = concatBytes(
    new Uint8Array([0x85, 0x41, 0x00, 0x58, 0x22]),
    tokenTypeCbor,
    new Uint8Array([0x69]),
    algorithm,
    new Uint8Array([0x00, 0x58, 0x21]),
    pubkey
  );
  const referenceHash = await sha256Bytes(reference);
  const imprint = concatBytes(new Uint8Array([0x00, 0x00]), referenceHash);
  const checksum = (await sha256Bytes(imprint)).slice(0, 4);
  return `DIRECT://${bytesToHex(concatBytes(imprint, checksum))}`;
}

export async function deriveIdentityFromMnemonic(mnemonic: string): Promise<LocalIdentity> {
  const clean = mnemonic.trim().replace(/\s+/g, " ");
  if (!validateMnemonic(clean)) throw new Error("That recovery phrase is not valid. Check each word and its order.");
  const master = identityFromMnemonicSync(clean);
  const info = deriveAddressInfo(master, BASE_PATH, 0, false);
  const directAddress = await deriveDirectAddressFromPrivateKey(info.privateKey);
  return { chainPubkey: info.publicKey.toLowerCase(), directAddress, nametag: null };
}

export function generateRecoveryPhrase(): string {
  return generateMnemonic(128);
}

export function isValidRecoveryPhrase(phrase: string): boolean {
  const clean = phrase.trim().replace(/\s+/g, " ");
  return clean.length > 0 && validateMnemonic(clean);
}

export function normalizeRecoveryPhrase(phrase: string): string {
  return phrase.trim().toLowerCase().replace(/\s+/g, " ");
}

function translateSdkError(error: unknown, fallback: string): Error {
  const err = error as Partial<SphereError> & { message?: string };
  const code = err?.code;
  switch (code) {
    case "INSUFFICIENT_BALANCE":
    case "SEND_INSUFFICIENT_BALANCE":
      return new Error("Your wallet does not have enough UCT to complete this payment.");
    case "INVALID_RECIPIENT":
      return new Error("The recipient address could not be resolved on Unicity. Confirm the payout address and try again.");
    case "NOT_INITIALIZED":
      return new Error("Unlock your wallet before continuing.");
    case "NETWORK_ERROR":
    case "TIMEOUT":
    case "AGGREGATOR_ERROR":
    case "TRANSPORT_ERROR":
      return new Error("Unicity could not be reached right now. Check your connection and try again.");
    case "INVALID_AMOUNT":
      return new Error("That UCT amount is not valid.");
    default:
      return new Error(err?.message && err.message.length < 220 ? err.message : fallback);
  }
}

function identityFromSphere(instance: Sphere): LocalIdentity {
  const id = instance.identity;
  if (!id?.directAddress || !id.chainPubkey) {
    throw new Error("The wallet did not expose an identity. Try unlocking it again.");
  }
  return {
    chainPubkey: id.chainPubkey.toLowerCase(),
    directAddress: id.directAddress,
    nametag: id.nametag ?? null,
  };
}

async function destroyActiveSphere(): Promise<void> {
  if (sphere) {
    try {
      await sphere.destroy();
    } catch {
      /* best effort */
    }
  }
  sphere = null;
  try {
    TokenRegistry.destroy();
  } catch {
    /* ignore */
  }
}

export async function clearLocalWalletStorage(): Promise<void> {
  await destroyActiveSphere();
  try {
    const providers = buildProviders();
    await Sphere.clear({ storage: providers.storage });
  } catch {
    /* ignore */
  }
}

async function initSphere(options: { mnemonic?: string; password: string; reset?: boolean }): Promise<Sphere> {
  requireBrowser();
  if (options.reset) {
    await clearLocalWalletStorage();
  } else {
    await destroyActiveSphere();
  }
  const providers = buildProviders();
  try {
    const result = await Sphere.init({
      ...providers,
      network: UNICITY_NETWORK,
      autoGenerate: false,
      ...(options.mnemonic ? { mnemonic: options.mnemonic } : {}),
      password: options.password,
    });
    sphere = result.sphere;
    return result.sphere;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/password|decrypt/i.test(message)) {
      throw new Error("That wallet password is not correct. Try again, or restore from your recovery phrase.");
    }
    if (/invalid mnemonic|checksum/i.test(message)) {
      throw new Error("That recovery phrase is not valid. Check each word and its order.");
    }
    if (/already initialized/i.test(message)) {
      await destroyActiveSphere();
      return initSphere({ ...options, reset: false });
    }
    throw translateSdkError(error, "The wallet could not be opened on this device.");
  }
}

export async function createLocalWallet(password: string): Promise<{ identity: LocalIdentity; mnemonic: string }> {
  if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
  const mnemonic = generateRecoveryPhrase();
  const expected = await deriveIdentityFromMnemonic(mnemonic);
  const instance = await initSphere({ mnemonic, password, reset: true });
  const identity = identityFromSphere(instance);
  if (identity.chainPubkey !== expected.chainPubkey || identity.directAddress !== expected.directAddress) {
    await destroyActiveSphere();
    throw new Error("The wallet did not initialize with the expected identity. Please try again.");
  }
  return { identity, mnemonic };
}

export async function importLocalWallet(mnemonicInput: string, password: string): Promise<LocalIdentity> {
  if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
  const mnemonic = normalizeRecoveryPhrase(mnemonicInput);
  const expected = await deriveIdentityFromMnemonic(mnemonic);
  const instance = await initSphere({ mnemonic, password, reset: true });
  const identity = identityFromSphere(instance);
  if (identity.chainPubkey !== expected.chainPubkey || identity.directAddress !== expected.directAddress) {
    await destroyActiveSphere();
    throw new Error("The imported wallet did not resolve to the expected Unicity address.");
  }
  return identity;
}

export async function walletExistsOnDevice(): Promise<boolean> {
  requireBrowser();
  try {
    const providers = buildProviders();
    return await Sphere.exists(providers.storage);
  } catch {
    return false;
  }
}

export async function unlockLocalWallet(password: string): Promise<LocalIdentity> {
  requireBrowser();
  const providers = buildProviders();
  const exists = await Sphere.exists(providers.storage);
  if (!exists) {
    throw new Error("No saved wallet was found on this device. Restore it from your recovery phrase.");
  }
  try {
    const instance = await initSphere({ password });
    return identityFromSphere(instance);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/password|decrypt|invalid/i.test(message) && !/no saved/i.test(message)) {
      throw new Error("That wallet password is not correct. Try again, or restore from your recovery phrase.");
    }
    throw translateSdkError(error, "The wallet could not be unlocked.");
  }
}

export async function lockLocalWallet(): Promise<void> {
  await destroyActiveSphere();
}

export async function getActiveSphere(): Promise<Sphere> {
  if (!sphere) throw new Error("Unlock your wallet to continue.");
  return sphere;
}

export function hasActiveSphere(): boolean {
  return Boolean(sphere);
}

export async function getRecoveryPhrase(): Promise<string> {
  const instance = await getActiveSphere();
  const phrase = instance.getMnemonic();
  if (!phrase) throw new Error("This wallet was not created from a recovery phrase.");
  return phrase;
}

export async function signLocalMessage(message: string): Promise<string> {
  const instance = await getActiveSphere();
  try {
    return instance.signMessage(message);
  } catch (error) {
    throw translateSdkError(error, "The wallet could not sign that request.");
  }
}

async function resolveCoinId(): Promise<string> {
  try {
    await Promise.race([
      TokenRegistry.waitForReady(),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    return getCoinIdBySymbol("UCT") || UCT_COIN_ID;
  } catch {
    return UCT_COIN_ID;
  }
}

export async function readLocalBalance(): Promise<BalanceState> {
  const instance = await getActiveSphere();
  const coinId = await resolveCoinId();
  try {
    const status = typeof instance.payments.connectionStatus === "function"
      ? instance.payments.connectionStatus()
      : "connected";
    const assets = await instance.payments.assets(coinId);
    const row = assets.find((asset) => asset.coinId.toLowerCase() === coinId.toLowerCase());
    if (!row) {
      if (status === "connected") {
        return { confirmed: "0", pending: "0", total: "0", status: "ok" };
      }
      return { confirmed: "0", pending: "0", total: "0", status: "unknown" };
    }
    const confirmed = BigInt(row.confirmedAmount || "0");
    const unconfirmed = BigInt(row.unconfirmedAmount || "0");
    const transferring = BigInt(row.transferringAmount || "0");
    const total = confirmed + unconfirmed + transferring;
    return {
      confirmed: fromBaseUnits(confirmed),
      pending: fromBaseUnits(unconfirmed + transferring),
      total: fromBaseUnits(total),
      status: "ok",
    };
  } catch {
    return { confirmed: "0", pending: "0", total: "0", status: "unknown" };
  }
}

export async function sendLocalUct(input: {
  recipient: string;
  amountBase: string;
  memo?: string;
}): Promise<SendResult> {
  const instance = await getActiveSphere();
  const coinId = await resolveCoinId();
  const amount = BigInt(input.amountBase);
  if (amount <= 0n) throw new Error("The payment amount must be greater than zero.");
  try {
    const result = await instance.payments.send({
      recipient: input.recipient,
      amount: amount.toString(),
      coinId,
      memo: input.memo?.slice(0, 180),
    });
    if (result.status === "failed" || result.error) {
      throw new Error(result.error || "The UCT transfer did not complete.");
    }
    return {
      transferId: result.id || `tr_${Date.now().toString(36)}`,
      status: result.status,
      deliveryPending: Boolean(result.deliveryPending),
      outcome: "confirmed",
    };
  } catch (error) {
    const err = error as Partial<SphereError> & { transferId?: string; message?: string };
    if (err?.code === "CERTIFICATION_UNCONFIRMED") {
      return {
        transferId: err.transferId || `uncertain_${Date.now().toString(36)}`,
        status: "pending_confirmation",
        deliveryPending: true,
        outcome: "pending_confirmation",
      };
    }
    throw translateSdkError(error, "The UCT transfer could not be completed.");
  }
}

export async function mintLocalTestUct(amountWhole = 100): Promise<string> {
  const instance = await getActiveSphere();
  const coinId = await resolveCoinId();
  const amount = BigInt(amountWhole) * 10n ** 18n;
  try {
    const result = await instance.payments.mint(coinId, amount);
    if (!result.success) {
      throw new Error(result.error || "The testnet faucet could not mint UCT for this wallet.");
    }
    return result.tokenId || "";
  } catch (error) {
    throw translateSdkError(error, "The testnet faucet could not mint UCT right now.");
  }
}

export function clearActiveMnemonicMemory(): void {
}
