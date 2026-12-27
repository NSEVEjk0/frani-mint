import crypto from "node:crypto";
import {
  getPublicKey,
  recoverPubkeyFromSignature,
  signMessage,
  verifySignedMessage,
} from "@unicitylabs/sphere-sdk";
import { APP_NAME, UNICITY_NETWORK } from "@/lib/shared/constants";
import { canonicalJson } from "@/lib/shared/canonical";

export const REGISTRY_VERSION = "1.0";
export const CERTIFICATE_VERSION = "franimint-cert/1";

export function sha256Hex(input: string | Uint8Array): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function randomHex(bytes: number): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function normalizeSignature(signature: string): string {
  return signature.trim().replace(/^0x/i, "").toLowerCase();
}

export function normalizePubkey(pubkey: string): string {
  return pubkey.trim().toLowerCase();
}

/** Validate the self-describing DIRECT address format and its four-byte checksum. */
export function isValidDirectAddress(address: string): boolean {
  const value = address.trim().toLowerCase();
  if (!/^direct:\/\/[0-9a-f]{76}$/.test(value)) return false;
  const hex = value.slice("DIRECT://".length);
  const bytes = Buffer.from(hex, "hex");
  if (bytes.length !== 38) return false;
  if (bytes[0] !== 0 || bytes[1] !== 0) return false;
  const body = bytes.subarray(0, 34);
  const checksum = bytes.subarray(34, 38);
  const expected = crypto.createHash("sha256").update(body).digest().subarray(0, 4);
  return crypto.timingSafeEqual(checksum, expected);
}

export function normalizeDirectAddress(address: string): string {
  return `DIRECT://${address.trim().replace(/^DIRECT:\/\//i, "").toLowerCase()}`;
}

/** Recover the compressed secp256k1 public key that produced a Sphere signature. */
export function recoverSigner(message: string, signature: string): string | null {
  try {
    const sig = normalizeSignature(signature);
    if (!/^[0-9a-f]{130}$/.test(sig)) return null;
    return recoverPubkeyFromSignature(message, sig).toLowerCase();
  } catch {
    return null;
  }
}

export function verifyWalletSignature(message: string, signature: string, pubkey: string): boolean {
  try {
    const sig = normalizeSignature(signature);
    const expected = normalizePubkey(pubkey);
    if (!/^[0-9a-f]{130}$/.test(sig)) return false;
    return verifySignedMessage(message, sig, expected);
  } catch {
    return false;
  }
}

export function signWithPrivateKey(privateKeyHex: string, message: string): string {
  const key = privateKeyHex.trim().replace(/^0x/i, "").toLowerCase();
  return signMessage(key, message);
}

/* ------------------------------ registry key ------------------------------ */

let cachedRegistryKey: { privateKey: string; publicKey: string } | null = null;

function resolveRegistryKey(): { privateKey: string; publicKey: string } {
  if (cachedRegistryKey) return cachedRegistryKey;
  let raw = process.env.REGISTRY_SIGNING_KEY?.trim();
  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("REGISTRY_SIGNING_KEY is not configured.");
    }
    // Development fallback only. Production fails closed.
    raw = crypto.createHash("sha256").update("frani-mint-development-registry-v1").digest("hex");
  }
  const privateKey = raw.replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(privateKey)) {
    throw new Error("REGISTRY_SIGNING_KEY must be a 32-byte hexadecimal private key.");
  }
  const publicKey = getPublicKey(privateKey).toLowerCase();
  cachedRegistryKey = { privateKey, publicKey };
  return cachedRegistryKey;
}

export function resetRegistryKeyCacheForTests(): void {
  cachedRegistryKey = null;
}

export function registryPublicKey(): string {
  return resolveRegistryKey().publicKey;
}

export function signRegistryPayload(payload: unknown): string {
  const { privateKey } = resolveRegistryKey();
  return signMessage(privateKey, `franimint-registry:v1\n${canonicalJson(payload)}`);
}

export function verifyRegistryPayload(
  payload: unknown,
  signature: string,
  publicKey = registryPublicKey()
): boolean {
  return verifyWalletSignature(
    `franimint-registry:v1\n${canonicalJson(payload)}`,
    signature,
    publicKey
  );
}

export function registryInfo() {
  return {
    name: `${APP_NAME} Registry`,
    publicKey: registryPublicKey(),
    network: UNICITY_NETWORK,
    version: REGISTRY_VERSION,
    certificateVersion: CERTIFICATE_VERSION,
  };
}

export function transferRegistryPayload(input: {
  nftId: string;
  from?: string | null;
  to: string;
  price?: string | null;
  txRef: string;
  at: string;
}) {
  return {
    version: "franimint-transfer/1",
    nftId: input.nftId,
    from: input.from ?? null,
    to: input.to,
    price: input.price ?? null,
    txRef: input.txRef,
    at: input.at,
  };
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}
