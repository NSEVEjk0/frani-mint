#!/usr/bin/env node
/**
 * Independent certificate verifier for Frani Mint provenance records.
 *
 * Usage:
 *   node scripts/verify-certificate.mjs path/to/certificate.json [registryPublicKey]
 *
 * Passing the registry public key published in the repository or at
 * /api/registry is recommended. Without it, the script still checks every
 * signature, using the key embedded in the certificate, and prints a warning
 * that the embedded key must be compared against the published key manually.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { recoverPubkeyFromSignature, verifySignedMessage } from "@unicitylabs/sphere-sdk";

function canonicalJson(value) {
  return JSON.stringify(sortValue(value));
}

function sortValue(value) {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(sortValue);
  const out = {};
  for (const key of Object.keys(value).sort()) {
    if (value[key] !== undefined) out[key] = sortValue(value[key]);
  }
  return out;
}

function sha256Hex(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function transferPayload(transfer, nftId) {
  return {
    version: "franimint-transfer/1",
    nftId,
    from: transfer.from ?? null,
    to: transfer.to,
    price: transfer.price ?? null,
    txRef: transfer.txRef,
    at: transfer.at,
  };
}

function line(manifest, label) {
  const match = manifest.match(new RegExp(`^${label}: (.+)$`, "m"));
  return match ? match[1].trim() : null;
}

function check(label, ok, detail) {
  console.log(`${ok ? "  PASS" : "  FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  return ok;
}

const [, , certPath, providedKey] = process.argv;
if (!certPath) {
  console.error("Usage: node scripts/verify-certificate.mjs path/to/certificate.json [registryPublicKey]");
  process.exit(2);
}

let cert;
try {
  cert = JSON.parse(fs.readFileSync(certPath, "utf8"));
} catch (error) {
  console.error(`Could not read or parse ${certPath}: ${error.message}`);
  process.exit(2);
}

console.log(`\nFrani Mint certificate verifier\nFile: ${certPath}\n`);

let ok = true;
const results = [];

const embeddedKey = cert?.registry?.publicKey ?? "";
if (providedKey) {
  results.push(check("Registry key matches the published key", embeddedKey.toLowerCase() === providedKey.toLowerCase()));
  if (embeddedKey.toLowerCase() !== providedKey.toLowerCase()) {
    console.error("  The certificate was signed by a different registry key than the one supplied.");
  }
} else {
  console.log("  NOTE  No registry key supplied. Using the key embedded in the certificate; compare it with /api/registry manually.");
}

const unsigned = {
  ...cert,
  registry: { name: cert.registry.name, publicKey: cert.registry.publicKey, version: cert.registry.version },
};
const registryMessage = `franimint-registry:v1\n${canonicalJson(unsigned)}`;
const registryOk = verifySignedMessage(registryMessage, cert.registry.signature, embeddedKey);
results.push(check("Registry signature", registryOk));

const creatorOk = verifySignedMessage(
  cert.creator.manifest,
  cert.creator.signature,
  cert.creator.chainPubkey
);
results.push(check("Creator manifest signature", creatorOk));

const metadataHash = sha256Hex(canonicalJson(cert.subject.metadata));
const metadataOk = metadataHash === cert.subject.metadataHash;
results.push(check("Metadata digest", metadataOk, metadataOk ? metadataHash.slice(0, 16) + "…" : `${metadataHash} != ${cert.subject.metadataHash}`));

const masterMetadataHash = cert.subject.metadata.masterMetadataHash ?? cert.subject.metadataHash;
const masterMediaHash = cert.subject.metadata.masterMediaHash ?? cert.subject.mediaHash;
const manifestMetadata = line(cert.creator.manifest, "Metadata Hash");
const manifestMedia = line(cert.creator.manifest, "Media Hash");
const manifestOk = manifestMetadata === masterMetadataHash && manifestMedia === masterMediaHash;
results.push(check("Manifest digests match metadata", manifestOk));

let transfersOk = cert.ownership.transfers.length > 0;
let lastTransfer = null;
for (const transfer of cert.ownership.transfers) {
  lastTransfer = transfer;
  if (!transfer.registrySignature) {
    transfersOk = false;
    console.log(`  FAIL  Transfer ${transfer.id} is missing a registry countersignature`);
    continue;
  }
  const payload = transferPayload(transfer, cert.subject.nftId);
  const valid = verifySignedMessage(
    `franimint-registry:v1\n${canonicalJson(payload)}`,
    transfer.registrySignature,
    embeddedKey
  );
  if (!valid) {
    transfersOk = false;
    console.log(`  FAIL  Transfer ${transfer.id} has an invalid registry countersignature`);
  }
}
results.push(check("Transfer chain countersignatures", transfersOk, `${cert.ownership.transfers.length} record(s)`));

const ownerOk = Boolean(lastTransfer) && lastTransfer.to.toLowerCase() === cert.ownership.currentOwner.chainPubkey.toLowerCase();
results.push(check("Latest transfer matches current owner", ownerOk));

// A useful diagnostic: recovering the signer proves which key actually signed.
try {
  const recovered = recoverPubkeyFromSignature(registryMessage, cert.registry.signature).toLowerCase();
  results.push(check("Registry signer recovery", recovered === embeddedKey.toLowerCase(), recovered.slice(0, 18) + "…"));
} catch {
  results.push(check("Registry signer recovery", false, "malformed signature"));
}

ok = results.every(Boolean);
console.log(`\nResult: ${ok ? "VALID certificate (offline checks passed)" : "INVALID certificate — see failures above"}`);
console.log("Note: offline verification cannot confirm that the record is still current in the live registry.");
console.log("For the live-registry comparison, use the verifier at /verify or POST /api/verify.\n");
process.exit(ok ? 0 : 1);
