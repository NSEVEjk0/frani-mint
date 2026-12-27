/**
 * Launch content seed for Frani Mint.
 *
 * Creates the verified Frani Mint studio, three curated generative collections,
 * sixteen signed works, a mix of fixed-price listings and timed auctions, and
 * verifies every certificate. Reads the official wallet from SEED_MNEMONIC and
 * signs with the configured registry key, so run this only with the production
 * environment loaded and a fresh (or explicitly reset) registry.
 *
 * Usage:
 *   RESET_FM=1 npm run seed
 */

import { deriveAddressInfo, identityFromMnemonicSync, signMessage } from "@unicitylabs/sphere-sdk";
import { deriveIdentityFromMnemonic } from "../src/lib/client/unicity";
import { ensureAccount, updateAccountProfile } from "../src/lib/server/accounts";
import { createCollection } from "../src/lib/server/collections";
import { createNftsFromDraft, prepareMintDraft } from "../src/lib/server/nfts";
import { createListingFromDraft, prepareListingDraft } from "../src/lib/server/listings";
import { verifyNftCertificate } from "../src/lib/server/certificates";
import { dbQuery, dbRun, ensureSchema, resetDbForTests } from "../src/lib/server/db";
import { registryInfo } from "../src/lib/server/signing";
import { resetMaintenanceThrottleForTests } from "../src/lib/server/maintenance";
import type { NftCardData } from "../src/lib/shared/types";

try {
  process.loadEnvFile(".env.local");
} catch {
  /* environment may already be provided by the caller */
}

const RESET = process.env.RESET_FM === "1";
const MNEMONIC = process.env.SEED_MNEMONIC?.trim();
const BASE_PATH = "m/44'/0'/0'";

if (!MNEMONIC) {
  console.error("SEED_MNEMONIC is required. Add it to .env.local or export it before running.");
  process.exit(1);
}

interface WorkSpec {
  key: string;
  name: string;
  description: string;
  editionSize: number;
  seed: number;
  style: "meridian" | "strata" | "aperture" | "bloom" | "signal" | "obsidian";
  palette: "champagne" | "ember" | "tide" | "moss" | "dusk" | "mono";
  theme: string;
  featured?: boolean;
  list?: { type: "fixed"; price: string } | { type: "auction"; price: string; reserve: string; buyout: string; increment: string };
}

interface CollectionSpec {
  slug: string;
  name: string;
  category: string;
  description: string;
  royaltyBps: number;
  works: WorkSpec[];
}

const COLLECTIONS: CollectionSpec[] = [
  {
    slug: "meridian-studies",
    name: "Meridian Studies",
    category: "Generative",
    description:
      "A curated series of quiet horizons, where a single seed governs the placement of a low sun and the mineral bands beneath it. Each work is composed in the browser from deterministic parameters, recorded with its own traits, and minted as a signed edition. The collection studies how little a landscape needs in order to feel like a place.",
    royaltyBps: 750,
    works: [
      {
        key: "meridian-1",
        name: "Meridian I — First Light",
        description:
          "The opening study in the series: a champagne sun held just above the first ridge, with thin strata gathering beneath it. Printed digitally at 1:1 and signed at mint.",
        editionSize: 1,
        seed: 110421,
        style: "meridian",
        palette: "champagne",
        theme: "First Light",
        featured: true,
        list: { type: "fixed", price: "32" },
      },
      {
        key: "meridian-2",
        name: "Meridian II — Low Sun",
        description:
          "A warmer horizon in ember tones, built around a wider solar disc and deeper bands of shadow. The composition rewards a slow look: the light gathers near the lower ridge rather than the sky.",
        editionSize: 5,
        seed: 220815,
        style: "meridian",
        palette: "ember",
        theme: "Low Sun",
        featured: true,
        list: { type: "fixed", price: "24" },
      },
      {
        key: "meridian-3",
        name: "Meridian III — Still Water",
        description:
          "A tide-coloured study of reflection and restraint. The sun sits low and the strata run almost flat, creating the sense of a surface that has just stopped moving.",
        editionSize: 1,
        seed: 331190,
        style: "strata",
        palette: "tide",
        theme: "Still Water",
        featured: true,
      },
      {
        key: "meridian-4",
        name: "Meridian IV — Afterglow",
        description:
          "A dusk composition with a soft violet sky and generous bands of colour. The palette shifts from pale lavender at the crown to deep ink at the base, like the last minutes of evening.",
        editionSize: 10,
        seed: 447026,
        style: "strata",
        palette: "dusk",
        theme: "Afterglow",
      },
      {
        key: "meridian-5",
        name: "Meridian V — Long Shadow",
        description:
          "An ember horizon drawn long and low, with a narrow column of light marking the centre. The piece is part of the Meridian series and pairs naturally with the lighter champagne works in the collection.",
        editionSize: 1,
        seed: 552814,
        style: "meridian",
        palette: "ember",
        theme: "Long Shadow",
        list: { type: "fixed", price: "45" },
      },
      {
        key: "meridian-6",
        name: "Meridian VI — Evening Line",
        description:
          "The closing work of the Meridian series: a wide, quiet horizon in champagne and tobacco tones, with a single bright point marking the vanishing line. The final auction in the series.",
        editionSize: 1,
        seed: 664501,
        style: "strata",
        palette: "champagne",
        theme: "Evening Line",
        featured: true,
        list: { type: "auction", price: "30", reserve: "40", buyout: "90", increment: "2" },
      },
    ],
  },
  {
    slug: "aperture-portraits",
    name: "Aperture Portraits",
    category: "Generative",
    description:
      "Portraits without faces. Each work in this collection builds a character out of rings, rays, and a single luminous core, as though a lens had been pointed at something that would not sit still. The series moves between strict concentric geometry and the softer language of bloom, always keeping the attention fixed at the centre.",
    royaltyBps: 500,
    works: [
      {
        key: "aperture-1",
        name: "Aperture No. 1 — The Witness",
        description:
          "The first portrait in the series and the most direct: a pale core surrounded by tilted rings that lean toward the viewer. A single bright point sits above the centre like a held glance.",
        editionSize: 1,
        seed: 710013,
        style: "aperture",
        palette: "champagne",
        theme: "The Witness",
        featured: true,
        list: { type: "fixed", price: "60" },
      },
      {
        key: "aperture-2",
        name: "Aperture No. 2 — Quiet Orbit",
        description:
          "A cooler, more distant portrait in tide tones. The rings are tighter and the core sits a little off-centre, giving the impression of something observed in the middle of a slow turn.",
        editionSize: 3,
        seed: 820349,
        style: "aperture",
        palette: "tide",
        theme: "Quiet Orbit",
        featured: true,
        list: { type: "fixed", price: "18" },
      },
      {
        key: "aperture-3",
        name: "Aperture No. 3 — Soft Machine",
        description:
          "A portrait that abandons the strict lens for overlapping petals in moss and cream. The centre remains the same quiet point of light, but the surrounding form feels grown rather than drawn.",
        editionSize: 1,
        seed: 931820,
        style: "bloom",
        palette: "moss",
        theme: "Soft Machine",
      },
      {
        key: "aperture-4",
        name: "Aperture No. 4 — Night Lens",
        description:
          "The darkest portrait in the collection: a dusk-toned bloom curling away from a small, steady core. It is the piece collectors imagine in a dim room, with the light doing very little and meaning a great deal.",
        editionSize: 5,
        seed: 1042777,
        style: "bloom",
        palette: "dusk",
        theme: "Night Lens",
        featured: true,
        list: { type: "auction", price: "24", reserve: "32", buyout: "75", increment: "1.5" },
      },
      {
        key: "aperture-5",
        name: "Aperture No. 5 — Halo",
        description:
          "The final study in the series returns to strict concentric geometry, now in champagne light with a wide, calm halo. The rings close around the core almost protectively.",
        editionSize: 1,
        seed: 1156022,
        style: "aperture",
        palette: "champagne",
        theme: "Halo",
        list: { type: "fixed", price: "85" },
      },
    ],
  },
  {
    slug: "signal-and-stone",
    name: "Signal & Stone",
    category: "Experimental",
    description:
      "Where measured signal meets mineral architecture. This collection pairs the precise, calibrated language of the Signal generator with the sharp, shadowed planes of Obsidian. The works are cooler and more structural than the studio's other series, built for collectors who like their digital objects to feel like instruments.",
    royaltyBps: 1000,
    works: [
      {
        key: "signal-1",
        name: "Signal I — Carrier",
        description:
          "A calm tide-toned field of interference lines with a single bright node marking the carrier. Precise, legible, and quietly technical.",
        editionSize: 1,
        seed: 1204511,
        style: "signal",
        palette: "tide",
        theme: "Carrier",
      },
      {
        key: "signal-2",
        name: "Signal II — Interference",
        description:
          "An ember signal study with overlapping waveforms and calibrated vertical marks. The composition reads like a transmission caught mid-shift.",
        editionSize: 1,
        seed: 1315982,
        style: "signal",
        palette: "ember",
        theme: "Interference",
        featured: true,
        list: { type: "fixed", price: "45" },
      },
      {
        key: "obsidian-1",
        name: "Obsidian I — Threshold",
        description:
          "An architectural fragment in monochrome: a tall faceted slab, a thin gold seam, and a beam of pale light crossing a dark room. The first stone work in the collection.",
        editionSize: 1,
        seed: 1427004,
        style: "obsidian",
        palette: "mono",
        theme: "Threshold",
        featured: true,
        list: { type: "fixed", price: "120" },
      },
      {
        key: "obsidian-2",
        name: "Obsidian II — Monolith",
        description:
          "A champagne-lit monolith rendered as two planes meeting under a sharp edge. A single circular trace hovers in the background like a survey mark.",
        editionSize: 2,
        seed: 1538119,
        style: "obsidian",
        palette: "champagne",
        theme: "Monolith",
        list: { type: "fixed", price: "38" },
      },
      {
        key: "signal-3",
        name: "Signal III — Night Index",
        description:
          "A monochrome signal drawing with densely layered waves and a quiet bright node. The closing work of the collection, issued as a unique edition.",
        editionSize: 1,
        seed: 1649231,
        style: "signal",
        palette: "mono",
        theme: "Night Index",
      },
    ],
  },
];

function sign(privateKey: string, message: string): string {
  return signMessage(privateKey, message);
}

async function resetRegistry(): Promise<void> {
  const tables = [
    "fm_notifications",
    "fm_favorites",
    "fm_follows",
    "fm_activity",
    "fm_transfers",
    "fm_orders",
    "fm_offers",
    "fm_bids",
    "fm_listings",
    "fm_listing_drafts",
    "fm_mint_drafts",
    "fm_nft_traits",
    "fm_nfts",
    "fm_collections",
    "fm_media",
    "fm_auth_nonces",
    "fm_accounts",
  ];
  for (const table of tables) {
    await dbRun(`DELETE FROM ${table}`);
  }
}

async function main() {
  await ensureSchema();
  resetMaintenanceThrottleForTests();

  const existing = await dbQuery<{ n: number }>(`SELECT COUNT(*) AS n FROM fm_nfts`);
  const count = Number(existing[0]?.n ?? 0);
  if (count > 0 && !RESET) {
    console.error(`The registry already contains ${count} works. Re-run with RESET_FM=1 only if you intend to replace launch content.`);
    process.exit(1);
  }
  if (RESET) {
    console.log("Resetting Frani Mint registry tables…");
    await resetRegistry();
  }

  const identity = await deriveIdentityFromMnemonic(MNEMONIC!);
  const master = identityFromMnemonicSync(MNEMONIC!);
  const info = deriveAddressInfo(master, BASE_PATH, 0, false);
  if (info.publicKey.toLowerCase() !== identity.chainPubkey) {
    throw new Error("Seed mnemonic derived two different public keys; aborting.");
  }
  console.log(`Registry public key: ${registryInfo().publicKey}`);
  console.log(`Official wallet: ${identity.directAddress}`);

  await ensureAccount(identity.chainPubkey, identity.directAddress, "franimint");
  const creator = await updateAccountProfile(identity.chainPubkey, {
    displayName: "Frani Mint",
    handle: "frani-studio",
    bio: "The curatorial studio behind Frani Mint. We publish small, carefully constructed collections of generative and digital work on Unicity, each piece signed by the creator and countersigned by the registry.",
    website: "https://frani-mint.vercel.app",
    xHandle: null,
  });
  await dbRun(`UPDATE fm_accounts SET verified = 1 WHERE chain_pubkey = ?`, [creator.chainPubkey]);

  const workIndex = new Map<string, NftCardData>();
  let totalWorks = 0;

  for (const spec of COLLECTIONS) {
    const collection = await createCollection(creator.chainPubkey, {
      name: spec.name,
      description: spec.description,
      category: spec.category,
      royaltyBps: spec.royaltyBps,
    });
    if (collection.slug !== spec.slug) {
      // Slugs are generated from the name; keep the canonical slug unambiguous.
      await dbRun(`UPDATE fm_collections SET slug = ? WHERE id = ?`, [spec.slug, collection.id]);
    }
    await dbRun(`UPDATE fm_collections SET verified = 1 WHERE id = ?`, [collection.id]);
    console.log(`\nCollection: ${spec.name} (${spec.slug})`);

    for (const work of spec.works) {
      const draft = await prepareMintDraft(creator, {
        collectionId: collection.id,
        name: work.name,
        description: work.description,
        editionSize: work.editionSize,
        mediaType: "generative",
        artSeed: work.seed,
        artStyle: work.style,
        artPalette: work.palette,
        traits: [
          { traitType: "Theme", value: work.theme },
          { traitType: "Curator", value: "Frani Mint" },
        ],
      });
      const signature = sign(info.privateKey, draft.message);
      const created = await createNftsFromDraft(creator, draft.draftId, signature);
      const primary = created.nfts[0];
      workIndex.set(work.key, primary);
      totalWorks += created.nfts.length;
      if (work.featured) {
        await dbRun(`UPDATE fm_nfts SET featured = 1 WHERE collection_id = ? AND name LIKE ?`, [
          collection.id,
          `${work.name}%`,
        ]);
      }
      console.log(`  Minted ${work.name}${work.editionSize > 1 ? ` (edition of ${work.editionSize})` : ""}`);
    }
  }

  let fixedCount = 0;
  let auctionCount = 0;
  console.log("\nListings:");
  for (const spec of COLLECTIONS) {
    for (const work of spec.works) {
      if (!work.list) continue;
      const primary = workIndex.get(work.key);
      if (!primary) continue;
      const listingDraft =
        work.list.type === "fixed"
          ? await prepareListingDraft(creator, {
              nftId: primary.id,
              saleType: "fixed",
              price: work.list.price,
              durationHours: 720,
            })
          : await prepareListingDraft(creator, {
              nftId: primary.id,
              saleType: "auction",
              price: work.list.price,
              durationHours: 168,
              reservePrice: work.list.reserve,
              buyoutPrice: work.list.buyout,
              minIncrement: work.list.increment,
            });
      const listingSig = sign(info.privateKey, listingDraft.message);
      await createListingFromDraft(creator, listingDraft.draftId, listingSig);
      if (work.list.type === "fixed") fixedCount += 1;
      else auctionCount += 1;
      console.log(`  ${work.list.type === "fixed" ? "Fixed" : "Auction"} · ${primary.name} · ${work.list.price} UCT`);
    }
  }

  console.log("\nVerifying certificates…");
  let verified = 0;
  for (const nft of workIndex.values()) {
    const result = await verifyNftCertificate(nft.id);
    if (!result.valid || !result.current) {
      console.error(`Certificate check failed for ${nft.name}: ${result.errors.join("; ")}`);
      process.exit(1);
    }
    verified += 1;
  }

  console.log(`\nSeed complete.`);
  console.log(`  Works: ${totalWorks}`);
  console.log(`  Collections: ${COLLECTIONS.length}`);
  console.log(`  Featured works: ${COLLECTIONS.reduce((sum, c) => sum + c.works.filter((w) => w.featured).length, 0)}`);
  console.log(`  Listings: ${fixedCount} fixed · ${auctionCount} auctions`);
  console.log(`  Certificates verified: ${verified}`);
  console.log(`  Home: http://localhost:3210/ (or the deployed URL)`);
  resetDbForTests();
}

main().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
