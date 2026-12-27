import type { SearchResult } from "@/lib/shared/types";
import { dbQuery, num, optStr, str } from "@/lib/server/db";
import { listNftCards } from "@/lib/server/nfts";
import { listCollectionCards } from "@/lib/server/collections";

export async function searchAll(query: string, viewerPubkey?: string | null): Promise<SearchResult> {
  const q = query.trim();
  if (!q) return { nfts: [], collections: [], accounts: [] };
  const term = `%${q}%`;
  const [nfts, collections, accountRows] = await Promise.all([
    listNftCards({ q, limit: 6, viewerPubkey }),
    listCollectionCards({ q, limit: 5, sort: "volume" }),
    dbQuery<Record<string, unknown>>(
      `SELECT chain_pubkey, direct_address, handle, display_name, avatar_url, verified
       FROM fm_accounts
       WHERE handle LIKE ? OR display_name LIKE ?
       ORDER BY verified DESC, created_at ASC LIMIT 5`,
      [term, term]
    ),
  ]);
  return {
    nfts: nfts.items,
    collections,
    accounts: accountRows.map((row) => ({
      chainPubkey: str(row, "chain_pubkey"),
      directAddress: str(row, "direct_address"),
      handle: str(row, "handle"),
      displayName: str(row, "display_name"),
      avatarUrl: optStr(row, "avatar_url"),
      verified: num(row, "verified") === 1,
    })),
  };
}
