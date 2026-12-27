import type { Metadata } from "next";
import { WatchlistClient } from "@/components/watchlist-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Saved works",
  description: "Keep a personal list of works you want to follow, compare, or collect on Frani Mint.",
  robots: { index: false, follow: false },
};

export default function WatchlistPage() {
  return <WatchlistClient />;
}
