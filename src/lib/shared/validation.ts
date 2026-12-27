import { z } from "zod";
import {
  COLLECTION_CATEGORIES,
  GENERATIVE_PALETTES,
  GENERATIVE_STYLES,
  MAX_EDITION_SIZE,
  MAX_ROYALTY_BPS,
  MAX_TRAITS,
  RESERVED_HANDLES,
} from "@/lib/shared/constants";
import { normalizeUctInput } from "@/lib/shared/money";

export const PUBKEY_RE = /^(02|03)[0-9a-f]{64}$/;
export const DIRECT_ADDRESS_RE = /^DIRECT:\/\/[0-9a-f]{76}$/;
export const HANDLE_RE = /^[a-z0-9][a-z0-9_-]{2,19}$/;
export const MEDIA_ID_RE = /^[0-9a-f]{64}$/;
export const ID_RE = /^[a-z]{2,5}_[a-z0-9]{6,40}$/;

export const pubkeySchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .refine((v) => PUBKEY_RE.test(v), "Invalid chain public key.");

export const directAddressSchema = z
  .string()
  .trim()
  .transform((v) => `DIRECT://${v.replace(/^DIRECT:\/\//i, "").toLowerCase()}`)
  .refine((v) => DIRECT_ADDRESS_RE.test(v), "Invalid Unicity direct address.");

export const uctAmountSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const normalized = normalizeUctInput(v);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid UCT amount with up to 6 decimal places." });
      return z.NEVER;
    }
    if (Number(normalized) <= 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Amount must be greater than zero." });
      return z.NEVER;
    }
    if (Number(normalized) > 1_000_000_000) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Amount exceeds the supported limit." });
      return z.NEVER;
    }
    return normalized;
  });

export const optionalUctAmountSchema = z
  .union([uctAmountSchema, z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" || v == null ? null : v));

const optionalSafeUrl = z
  .union([
    z
      .string()
      .trim()
      .max(300)
      .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Enter a complete http or https URL."),
    z.null(),
  ])
  .optional()
  .transform((v) => (v ? v : null));

const optionalXHandle = z
  .union([
    z
      .string()
      .trim()
      .max(16)
      .refine((v) => v === "" || /^@?[A-Za-z0-9_]{1,15}$/.test(v), "Enter a valid X handle."),
    z.null(),
  ])
  .optional()
  .transform((v) => {
    if (!v) return null;
    return v.replace(/^@/, "");
  });

export const authChallengeSchema = z.object({
  chainPubkey: pubkeySchema,
  directAddress: directAddressSchema,
  nametag: z.string().trim().max(40).optional().nullable(),
});

export const authVerifySchema = z.object({
  message: z.string().min(20).max(4000),
  signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/, "Invalid signature."),
  chainPubkey: pubkeySchema,
  directAddress: directAddressSchema,
  nametag: z.string().trim().max(40).optional().nullable(),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => HANDLE_RE.test(v), "Handles use 3–20 lowercase letters, numbers, underscores, or hyphens.")
    .refine((v) => !RESERVED_HANDLES.has(v), "That handle is reserved."),
  bio: z.string().trim().max(280).optional().default(""),
  avatarMediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
  bannerMediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
  website: optionalSafeUrl,
  xHandle: optionalXHandle,
});

export const collectionCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(1000).optional().default(""),
  category: z.enum(COLLECTION_CATEGORIES).default("Art"),
  royaltyBps: z.coerce.number().int().min(0).max(MAX_ROYALTY_BPS).default(500),
  avatarMediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
  coverMediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
  website: optionalSafeUrl,
  xHandle: optionalXHandle,
});

export const collectionUpdateSchema = collectionCreateSchema.partial();

export const traitSchema = z.object({
  traitType: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(80),
});

export const mintPrepareSchema = z
  .object({
    collectionId: z.string().trim().regex(ID_RE, "Select a collection."),
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(2000).optional().default(""),
    editionSize: z.coerce.number().int().min(1).max(MAX_EDITION_SIZE).default(1),
    mediaType: z.enum(["image", "ai", "generative", "video", "audio"]),
    mediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
    animationUrl: optionalSafeUrl,
    posterMediaId: z.string().trim().regex(MEDIA_ID_RE).nullable().optional(),
    artSeed: z.coerce.number().int().min(1).max(2_147_483_646).nullable().optional(),
    artStyle: z
      .string()
      .trim()
      .refine((v) => !v || GENERATIVE_STYLES.some((s) => s.id === v), "Unknown generative style.")
      .nullable()
      .optional(),
    artPalette: z
      .string()
      .trim()
      .refine((v) => !v || GENERATIVE_PALETTES.some((p) => p.id === v), "Unknown generative palette.")
      .nullable()
      .optional(),
    traits: z.array(traitSchema).max(MAX_TRAITS).optional().default([]),
    royaltyBps: z.coerce.number().int().min(0).max(MAX_ROYALTY_BPS).optional(),
  })
  .superRefine((value, ctx) => {
    if ((value.mediaType === "image" || value.mediaType === "ai") && !value.mediaId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["mediaId"], message: "Upload an image for this work." });
    }
    if (value.mediaType === "generative") {
      if (!value.artSeed) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["artSeed"], message: "Choose a generative seed." });
      }
      if (!value.artStyle) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["artStyle"], message: "Choose a generative style." });
      }
      if (!value.artPalette) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["artPalette"], message: "Choose a palette." });
      }
    }
    if (value.mediaType === "video" || value.mediaType === "audio") {
      if (!value.animationUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["animationUrl"],
          message: "Enter a direct link to the media file.",
        });
      }
    }
    const seen = new Set<string>();
    for (const trait of value.traits ?? []) {
      const key = trait.traitType.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["traits"], message: "Trait names must be unique." });
      }
      seen.add(key);
    }
  });

export const mintCreateSchema = z.object({
  draftId: z.string().trim().regex(/^drf_[a-z0-9]{8,40}$/),
  signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/),
});

export const listingPrepareSchema = z
  .object({
    nftId: z.string().trim().regex(ID_RE, "Invalid asset."),
    saleType: z.enum(["fixed", "auction"]),
    price: uctAmountSchema,
    durationHours: z.coerce.number().int().min(0).max(720),
    reservePrice: optionalUctAmountSchema,
    buyoutPrice: optionalUctAmountSchema,
    minIncrement: optionalUctAmountSchema,
  })
  .superRefine((value, ctx) => {
    if (value.saleType === "fixed") {
      if (value.durationHours !== 0 && value.durationHours < 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["durationHours"], message: "Choose a valid listing duration." });
      }
      if (value.reservePrice || value.buyoutPrice || value.minIncrement) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["saleType"], message: "Reserve, buyout, and increment apply to auctions only." });
      }
    } else {
      if (value.durationHours < 1 || value.durationHours > 336) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["durationHours"], message: "Auctions run between 1 and 336 hours." });
      }
      if (value.reservePrice && Number(value.reservePrice) < Number(value.price)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reservePrice"], message: "The reserve cannot be below the starting price." });
      }
      if (value.buyoutPrice) {
        const floor = Number(value.reservePrice ?? value.price);
        if (Number(value.buyoutPrice) < floor) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["buyoutPrice"], message: "The buyout price must be at least the reserve price." });
        }
      }
      if (value.minIncrement && Number(value.minIncrement) <= 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["minIncrement"], message: "The minimum increment must be greater than zero." });
      }
    }
  });

export const listingCreateSchema = z.object({
  draftId: z.string().trim().regex(/^lsd_[a-z0-9]{8,40}$/),
  signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/),
});

export const listingUpdateSchema = z.object({
  action: z.enum(["cancel", "update_price"]),
  price: uctAmountSchema.optional(),
});

export const bidCreateSchema = z.object({
  amount: uctAmountSchema,
  signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/),
});

export const offerCreateSchema = z.object({
  nftId: z.string().trim().regex(ID_RE, "Invalid asset."),
  price: uctAmountSchema,
  expiresInHours: z.coerce.number().int().refine((v) => [24, 72, 168].includes(v), "Choose a valid offer expiry."),
  message: z.string().trim().max(280).optional().default(""),
});

export const offerActionSchema = z
  .object({
    action: z.enum(["accept", "reject", "withdraw"]),
    signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action === "accept" && !value.signature) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["signature"], message: "Your signature is required to accept an offer." });
    }
  });

export const orderConfirmSchema = z.object({
  legs: z
    .array(
      z.object({
        role: z.string().trim().min(2).max(40),
        amountBase: z.string().trim().regex(/^\d+$/),
        recipientAddress: directAddressSchema,
        transferId: z.string().trim().min(4).max(200),
        status: z.string().trim().min(2).max(40),
      })
    )
    .min(1)
    .max(6),
  signature: z.string().trim().regex(/^[0-9a-fA-F]{130}$/),
});

export const mediaUploadSchema = z.object({
  dataUrl: z.string().min(30).max(8_000_000),
  width: z.coerce.number().int().min(1).max(10_000).optional(),
  height: z.coerce.number().int().min(1).max(10_000).optional(),
  blurDataUrl: z.string().max(4000).optional(),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
});

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message || "The submitted request is not valid.";
}
