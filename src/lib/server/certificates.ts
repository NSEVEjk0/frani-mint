import type { CertificatePayload, MediaType, Trait, VerifyResult } from "@/lib/shared/types";
import { canonicalJson } from "@/lib/shared/canonical";
import { dbOne, dbQuery, jsonOr, num, optStr, str } from "@/lib/server/db";
import { badRequest, notFound } from "@/lib/server/errors";
import {
  CERTIFICATE_VERSION,
  REGISTRY_VERSION,
  registryInfo,
  registryPublicKey,
  sha256Hex,
  signRegistryPayload,
  transferRegistryPayload,
  verifyRegistryPayload,
  verifyWalletSignature,
} from "@/lib/server/signing";
import { APP_NAME, UNICITY_NETWORK } from "@/lib/shared/constants";

type Row = Record<string, unknown>;

function parseManifestLine(manifest: string, label: string): string | null {
  const match = manifest.match(new RegExp(`^${label}: (.+)$`, "m"));
  return match ? match[1].trim() : null;
}

export async function buildCertificate(nftId: string): Promise<CertificatePayload> {
  const nft = await dbOne<Row>(`SELECT * FROM fm_nfts WHERE id = ?`, [nftId]);
  if (!nft) throw notFound("That work");
  const collection = await dbOne<Row>(`SELECT * FROM fm_collections WHERE id = ?`, [str(nft, "collection_id")]);
  if (!collection) throw notFound("The collection for that work");

  const transferRows = await dbQuery<Row>(
    `SELECT * FROM fm_transfers WHERE nft_id = ? ORDER BY created_at ASC`,
    [nftId]
  );
  const currentOwner = await dbOne<Row>(
    `SELECT * FROM fm_accounts WHERE chain_pubkey = ?`,
    [str(nft, "owner_pubkey")]
  );
  const creator = await dbOne<Row>(
    `SELECT * FROM fm_accounts WHERE chain_pubkey = ?`,
    [str(nft, "creator_pubkey")]
  );
  const meta = registryInfo();

  const unsigned = {
    version: CERTIFICATE_VERSION as CertificatePayload["version"],
    network: UNICITY_NETWORK as CertificatePayload["network"],
    issuedAt: new Date().toISOString(),
    subject: {
      nftId: str(nft, "id"),
      tokenId: str(nft, "token_id"),
      name: str(nft, "name"),
      description: str(nft, "description"),
      collectionId: str(nft, "collection_id"),
      collectionName: str(collection, "name"),
      editionNumber: num(nft, "edition_number", 1),
      editionSize: num(nft, "edition_size", 1),
      mediaType: str(nft, "media_type") as MediaType,
      mediaHash: str(nft, "media_hash"),
      metadataHash: str(nft, "metadata_hash"),
      metadata: jsonOr<Record<string, unknown>>(nft.metadata_json, {}),
      traits: jsonOr<Trait[]>(nft.traits_json, []),
      mintedAt: str(nft, "minted_at"),
    },
    creator: {
      chainPubkey: str(nft, "creator_pubkey"),
      directAddress: str(nft, "creator_address"),
      handle: creator ? str(creator, "handle") : "",
      signature: str(nft, "mint_signature"),
      manifest: str(nft, "mint_manifest_json"),
    },
    ownership: {
      currentOwner: {
        chainPubkey: str(nft, "owner_pubkey"),
        directAddress: str(nft, "owner_address"),
        handle: currentOwner ? str(currentOwner, "handle") : "",
      },
      transfers: transferRows.map((row) => ({
        id: str(row, "id"),
        from: optStr(row, "from_pubkey"),
        to: str(row, "to_pubkey"),
        price: optStr(row, "price"),
        txRef: str(row, "tx_ref"),
        authorizationSignature: optStr(row, "authorization_signature"),
        paymentSignature: optStr(row, "payment_signature"),
        registrySignature: optStr(row, "registry_signature"),
        at: str(row, "created_at"),
      })),
    },
    registry: {
      name: meta.name,
      publicKey: meta.publicKey,
      version: REGISTRY_VERSION,
    },
  };

  const signature = signRegistryPayload(unsigned);
  return {
    ...unsigned,
    registry: { ...unsigned.registry, signature },
  } as CertificatePayload;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown, label: string): string {
  if (typeof value !== "string") throw badRequest(`The certificate field "${label}" is missing or malformed.`);
  return value;
}

function parseCertificate(input: unknown): CertificatePayload {
  if (!isRecord(input)) throw badRequest("The certificate must be a JSON object.");
  const subject = input.subject;
  const creator = input.creator;
  const ownership = input.ownership;
  const registry = input.registry;
  if (!isRecord(subject) || !isRecord(creator) || !isRecord(ownership) || !isRecord(registry)) {
    throw badRequest("The certificate is missing one or more required sections.");
  }
  const currentOwner = ownership.currentOwner;
  if (!isRecord(currentOwner)) throw badRequest("The certificate is missing its ownership record.");
  const transfers = Array.isArray(ownership.transfers) ? ownership.transfers : [];
  const cert: CertificatePayload = {
    version: asString(input.version, "version") as CertificatePayload["version"],
    network: asString(input.network, "network") as CertificatePayload["network"],
    issuedAt: asString(input.issuedAt, "issuedAt"),
    subject: {
      nftId: asString(subject.nftId, "subject.nftId"),
      tokenId: asString(subject.tokenId, "subject.tokenId"),
      name: asString(subject.name, "subject.name"),
      description: typeof subject.description === "string" ? subject.description : "",
      collectionId: asString(subject.collectionId, "subject.collectionId"),
      collectionName: asString(subject.collectionName, "subject.collectionName"),
      editionNumber: Number(subject.editionNumber) || 1,
      editionSize: Number(subject.editionSize) || 1,
      mediaType: asString(subject.mediaType, "subject.mediaType") as MediaType,
      mediaHash: asString(subject.mediaHash, "subject.mediaHash"),
      metadataHash: asString(subject.metadataHash, "subject.metadataHash"),
      metadata: isRecord(subject.metadata) ? subject.metadata : {},
      traits: Array.isArray(subject.traits) ? (subject.traits as Trait[]) : [],
      mintedAt: asString(subject.mintedAt, "subject.mintedAt"),
    },
    creator: {
      chainPubkey: asString(creator.chainPubkey, "creator.chainPubkey"),
      directAddress: asString(creator.directAddress, "creator.directAddress"),
      handle: typeof creator.handle === "string" ? creator.handle : "",
      signature: asString(creator.signature, "creator.signature"),
      manifest: asString(creator.manifest, "creator.manifest"),
    },
    ownership: {
      currentOwner: {
        chainPubkey: asString(currentOwner.chainPubkey, "ownership.currentOwner.chainPubkey"),
        directAddress: asString(currentOwner.directAddress, "ownership.currentOwner.directAddress"),
        handle: typeof currentOwner.handle === "string" ? currentOwner.handle : "",
      },
      transfers: transfers.map((entry, index) => {
        if (!isRecord(entry)) throw badRequest(`Transfer ${index + 1} is malformed.`);
        return {
          id: asString(entry.id, `transfers[${index}].id`),
          from: typeof entry.from === "string" ? entry.from : null,
          to: asString(entry.to, `transfers[${index}].to`),
          price: typeof entry.price === "string" ? entry.price : null,
          txRef: asString(entry.txRef, `transfers[${index}].txRef`),
          authorizationSignature: typeof entry.authorizationSignature === "string" ? entry.authorizationSignature : null,
          paymentSignature: typeof entry.paymentSignature === "string" ? entry.paymentSignature : null,
          registrySignature: typeof entry.registrySignature === "string" ? entry.registrySignature : null,
          at: asString(entry.at, `transfers[${index}].at`),
        };
      }),
    },
    registry: {
      name: asString(registry.name, "registry.name"),
      publicKey: asString(registry.publicKey, "registry.publicKey"),
      version: typeof registry.version === "string" ? registry.version : REGISTRY_VERSION,
      signature: asString(registry.signature, "registry.signature"),
    },
  };
  return cert;
}

function unsignedCertificate(cert: CertificatePayload) {
  const { signature: _signature, ...registry } = cert.registry;
  return { ...cert, registry };
}

export function verifyCertificateObject(raw: unknown): VerifyResult {
  const errors: string[] = [];
  let cert: CertificatePayload;
  try {
    cert = parseCertificate(raw);
  } catch (error) {
    return {
      valid: false,
      registryValid: false,
      creatorSignatureValid: false,
      hashesValid: false,
      current: false,
      errors: [error instanceof Error ? error.message : "The certificate could not be read."],
    };
  }

  const expectedRegistry = registryPublicKey();
  let registryValid = false;
  if (cert.registry.publicKey.toLowerCase() !== expectedRegistry.toLowerCase()) {
    errors.push("This certificate was signed by a different registry key than the current Frani Mint registry.");
  } else if (!verifyRegistryPayload(unsignedCertificate(cert), cert.registry.signature, cert.registry.publicKey)) {
    errors.push("The registry signature on this certificate is not valid.");
  } else {
    registryValid = true;
  }

  const creatorSignatureValid = verifyWalletSignature(
    cert.creator.manifest,
    cert.creator.signature,
    cert.creator.chainPubkey
  );
  if (!creatorSignatureValid) {
    errors.push("The creator signature does not match the certificate manifest and creator key.");
  }

  const metadataHashComputed = sha256Hex(canonicalJson(cert.subject.metadata));
  let hashesValid = true;
  if (metadataHashComputed !== cert.subject.metadataHash) {
    hashesValid = false;
    errors.push("The metadata hash does not match the metadata included with the certificate.");
  }
  if (!/^[0-9a-f]{64}$/.test(cert.subject.metadataHash)) {
    hashesValid = false;
    errors.push("The metadata hash is not a valid SHA-256 digest.");
  }
  const manifestMetadataHash = parseManifestLine(cert.creator.manifest, "Metadata Hash");
  const manifestMediaHash = parseManifestLine(cert.creator.manifest, "Media Hash");
  const masterMetadataHash = typeof cert.subject.metadata.masterMetadataHash === "string"
    ? cert.subject.metadata.masterMetadataHash
    : cert.subject.metadataHash;
  const masterMediaHash = typeof cert.subject.metadata.masterMediaHash === "string"
    ? cert.subject.metadata.masterMediaHash
    : cert.subject.mediaHash;
  if (!manifestMetadataHash || manifestMetadataHash !== masterMetadataHash) {
    hashesValid = false;
    errors.push("The metadata digest in the creator manifest does not match the master metadata.");
  }
  if (!manifestMediaHash || manifestMediaHash !== masterMediaHash) {
    hashesValid = false;
    errors.push("The media digest in the creator manifest does not match the master media record.");
  }

  let transferChainValid = true;
  if (cert.ownership.transfers.length === 0) {
    transferChainValid = false;
    errors.push("The certificate does not include a mint transfer.");
  } else {
    for (const transfer of cert.ownership.transfers) {
      if (!transfer.registrySignature) {
        transferChainValid = false;
        errors.push(`Transfer ${transfer.id} is missing its registry countersignature.`);
        continue;
      }
      const payload = transferRegistryPayload({
        nftId: cert.subject.nftId,
        from: transfer.from,
        to: transfer.to,
        price: transfer.price,
        txRef: transfer.txRef,
        at: transfer.at,
      });
      if (!verifyRegistryPayload(payload, transfer.registrySignature, cert.registry.publicKey)) {
        transferChainValid = false;
        errors.push(`Transfer ${transfer.id} has an invalid registry countersignature.`);
      }
    }
  }
  if (transferChainValid && cert.ownership.transfers.length > 0) {
    const last = cert.ownership.transfers[cert.ownership.transfers.length - 1];
    if (last.to.toLowerCase() !== cert.ownership.currentOwner.chainPubkey.toLowerCase()) {
      transferChainValid = false;
      errors.push("The latest transfer does not match the current owner listed on the certificate.");
    }
  }
  if (!transferChainValid) hashesValid = false;

  const valid = registryValid && creatorSignatureValid && hashesValid && transferChainValid;
  return {
    valid,
    registryValid,
    creatorSignatureValid,
    hashesValid,
    current: false,
    errors,
    certificate: cert,
    subject: cert.subject,
  };
}

export async function verifyCertificateAgainstRegistry(raw: unknown): Promise<VerifyResult> {
  const result = verifyCertificateObject(raw);
  if (!result.certificate) return result;
  const cert = result.certificate;
  const row = await dbOne<Row>(
    `SELECT id, owner_pubkey, metadata_hash, status FROM fm_nfts WHERE id = ?`,
    [cert.subject.nftId]
  );
  if (!row) {
    return {
      ...result,
      current: false,
      errors: [...result.errors, "This work is not present in the current Frani Mint registry."],
    };
  }
  const ownerMatches = str(row, "owner_pubkey") === cert.ownership.currentOwner.chainPubkey.toLowerCase();
  const metadataMatches = str(row, "metadata_hash") === cert.subject.metadataHash;
  const current = ownerMatches && metadataMatches;
  const errors = [...result.errors];
  if (!ownerMatches) errors.push("The current owner in the registry differs from the certificate.");
  if (!metadataMatches) errors.push("The registry metadata digest differs from the certificate.");
  return { ...result, current, errors };
}

export async function getCertificateForNft(nftId: string): Promise<CertificatePayload> {
  return buildCertificate(nftId);
}

export async function verifyNftCertificate(nftId: string): Promise<VerifyResult> {
  const cert = await buildCertificate(nftId);
  return verifyCertificateAgainstRegistry(cert);
}

export { APP_NAME };
