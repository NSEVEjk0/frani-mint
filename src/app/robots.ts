import type { MetadataRoute } from "next";
import { APP_URL } from "@/lib/shared/constants";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/explore", "/collections", "/asset/", "/creators/", "/auctions", "/activity", "/docs"],
        disallow: ["/api/", "/studio", "/create", "/checkout/", "/verify"],
      },
    ],
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
