import type { MetadataRoute } from "next";
import { APP_URL } from "@/lib/shared/constants";
import { dbQuery } from "@/lib/server/db";
import { str } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${APP_URL}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${APP_URL}/explore`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${APP_URL}/collections`, changeFrequency: "daily", priority: 0.8 },
    { url: `${APP_URL}/auctions`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${APP_URL}/creators`, changeFrequency: "daily", priority: 0.7 },
    { url: `${APP_URL}/activity`, changeFrequency: "hourly", priority: 0.6 },
    { url: `${APP_URL}/agents`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${APP_URL}/verify`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${APP_URL}/docs`, changeFrequency: "weekly", priority: 0.5 },
  ];

  try {
    const [collectionRows, nftRows, creatorRows] = await Promise.all([
      dbQuery<Record<string, unknown>>(`SELECT slug, updated_at FROM fm_collections ORDER BY updated_at DESC LIMIT 500`),
      dbQuery<Record<string, unknown>>(`SELECT id, updated_at FROM fm_nfts WHERE status = 'active' ORDER BY updated_at DESC LIMIT 2000`),
      dbQuery<Record<string, unknown>>(
        `SELECT handle, updated_at FROM fm_accounts WHERE chain_pubkey IN (SELECT DISTINCT creator_pubkey FROM fm_nfts WHERE status = 'active') ORDER BY updated_at DESC LIMIT 500`
      ),
    ]);
    return [
      ...staticRoutes,
      ...collectionRows.map((row) => ({
        url: `${APP_URL}/collections/${str(row, "slug")}`,
        lastModified: str(row, "updated_at") || undefined,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
      ...nftRows.map((row) => ({
        url: `${APP_URL}/asset/${str(row, "id")}`,
        lastModified: str(row, "updated_at") || undefined,
        changeFrequency: "daily" as const,
        priority: 0.7,
      })),
      ...creatorRows.map((row) => ({
        url: `${APP_URL}/creators/${str(row, "handle")}`,
        lastModified: str(row, "updated_at") || undefined,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
