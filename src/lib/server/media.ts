import { MAX_MEDIA_BYTES } from "@/lib/shared/constants";
import { dbOne, dbQuery, dbRun, nowIso, num, optStr, str } from "@/lib/server/db";
import { badRequest, notFound } from "@/lib/server/errors";
import { sha256Hex } from "@/lib/server/signing";

type Row = Record<string, unknown>;

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i;

function sniffMime(bytes: Buffer): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export interface SavedMedia {
  id: string;
  url: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
}

function rowToSaved(row: Row): SavedMedia {
  const id = str(row, "id");
  return {
    id,
    url: `/api/media/${id}`,
    mime: str(row, "mime"),
    size: num(row, "size"),
    width: row.width == null ? null : num(row, "width"),
    height: row.height == null ? null : num(row, "height"),
    blurDataUrl: optStr(row, "blur_data_url"),
  };
}

export async function saveMediaBytes(input: {
  bytes: Buffer;
  mime?: string;
  width?: number | null;
  height?: number | null;
  blurDataUrl?: string | null;
  ownerPubkey?: string | null;
  allowSvg?: boolean;
}): Promise<SavedMedia> {
  const { bytes } = input;
  if (!bytes.length) throw badRequest("The uploaded image is empty.", "EMPTY_MEDIA");
  if (bytes.length > MAX_MEDIA_BYTES) {
    throw badRequest("The image is larger than 4 MB after compression. Choose a smaller file.", "MEDIA_TOO_LARGE");
  }
  const detected = sniffMime(bytes);
  const mime = input.mime && ALLOWED_MIME.has(input.mime) ? input.mime : detected;
  if (!mime || !ALLOWED_MIME.has(mime)) {
    throw badRequest("Upload a JPEG, PNG, or WebP image.", "UNSUPPORTED_MEDIA");
  }
  if (detected && detected !== mime) {
    throw badRequest("The image content does not match its declared file type.", "MEDIA_MISMATCH");
  }
  const id = sha256Hex(bytes);
  const existing = await dbOne<Row>(`SELECT * FROM fm_media WHERE id = ?`, [id]);
  if (existing) return rowToSaved(existing);

  const width = input.width && input.width > 0 && input.width <= 10_000 ? Math.round(input.width) : null;
  const height = input.height && input.height > 0 && input.height <= 10_000 ? Math.round(input.height) : null;
  const blur =
    input.blurDataUrl && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(input.blurDataUrl) && input.blurDataUrl.length <= 4000
      ? input.blurDataUrl
      : null;
  await dbRun(
    `INSERT INTO fm_media (id, mime, size, width, height, blur_data_url, data, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      mime,
      bytes.length,
      width,
      height,
      blur,
      new Uint8Array(bytes),
      input.ownerPubkey?.toLowerCase() ?? null,
      nowIso(),
    ]
  );
  return { id, url: `/api/media/${id}`, mime, size: bytes.length, width, height, blurDataUrl: blur };
}

export async function saveMediaFromDataUrl(input: {
  dataUrl: string;
  width?: number;
  height?: number;
  blurDataUrl?: string;
  ownerPubkey?: string | null;
}): Promise<SavedMedia> {
  const match = DATA_URL_RE.exec(input.dataUrl.trim());
  if (!match) throw badRequest("Upload a JPEG, PNG, or WebP image.", "UNSUPPORTED_MEDIA");
  const mime = match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, "");
  if (base64.length > Math.ceil((MAX_MEDIA_BYTES * 4) / 3) + 1024) {
    throw badRequest("The image is larger than 4 MB after compression. Choose a smaller file.", "MEDIA_TOO_LARGE");
  }
  let bytes: Buffer;
  try {
    bytes = Buffer.from(base64, "base64");
  } catch {
    throw badRequest("The uploaded image could not be decoded.", "INVALID_MEDIA");
  }
  return saveMediaBytes({
    bytes,
    mime,
    width: input.width,
    height: input.height,
    blurDataUrl: input.blurDataUrl,
    ownerPubkey: input.ownerPubkey,
  });
}

export async function getMedia(id: string): Promise<{
  id: string;
  mime: string;
  size: number;
  data: Uint8Array;
} | null> {
  if (!/^[0-9a-f]{64}$/.test(id)) return null;
  const row = await dbOne<Row>(
    `SELECT id, mime, size, data FROM fm_media WHERE id = ?`,
    [id]
  );
  if (!row) return null;
  const raw = row.data;
  let data: Uint8Array;
  if (raw instanceof Uint8Array) {
    data = raw;
  } else if (raw instanceof ArrayBuffer) {
    data = new Uint8Array(raw);
  } else if (Array.isArray(raw)) {
    data = Uint8Array.from(raw as number[]);
  } else if (typeof raw === "string") {
    data = new Uint8Array(Buffer.from(raw, "binary"));
  } else {
    return null;
  }
  return { id: str(row, "id"), mime: str(row, "mime"), size: num(row, "size"), data };
}

export async function mediaMeta(id: string): Promise<SavedMedia | null> {
  if (!/^[0-9a-f]{64}$/.test(id)) return null;
  const row = await dbOne<Row>(
    `SELECT id, mime, size, width, height, blur_data_url FROM fm_media WHERE id = ?`,
    [id]
  );
  return row ? rowToSaved(row) : null;
}

export async function requireMedia(id: string): Promise<SavedMedia> {
  const media = await mediaMeta(id);
  if (!media) throw notFound("That uploaded image");
  return media;
}

export async function listMediaByOwner(ownerPubkey: string): Promise<SavedMedia[]> {
  const rows = await dbQuery<Row>(
    `SELECT id, mime, size, width, height, blur_data_url FROM fm_media WHERE created_by = ? ORDER BY created_at DESC LIMIT 100`,
    [ownerPubkey.toLowerCase()]
  );
  return rows.map(rowToSaved);
}
