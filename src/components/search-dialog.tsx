"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Search, Sparkles, Users } from "lucide-react";
import type { SearchResult } from "@/lib/shared/types";
import { apiFetch } from "@/lib/client/api";
import { formatUct } from "@/lib/shared/money";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NftMedia } from "@/components/nft-media";
import { Avatar } from "@/components/avatar";
import { VerifiedSeal } from "@/components/verified-seal";
import { GenerativeArt } from "@/components/generative-art";
import { hashString } from "@/lib/shared/generative";

const SUGGESTIONS = [
  { label: "Buy now", href: "/explore?tab=fixed", icon: Sparkles },
  { label: "Live auctions", href: "/auctions", icon: Sparkles },
  { label: "Top collections", href: "/collections", icon: Sparkles },
  { label: "Creators", href: "/creators", icon: Users },
];

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(null);
      setError("");
      setLoading(false);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const clean = query.trim();
    if (clean.length < 2) {
      setResults(null);
      setLoading(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    setResults(null);
    setLoading(true);
    setError("");
    const timer = window.setTimeout(async () => {
      try {
        const data = await apiFetch<SearchResult>(`/api/search?q=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        });
        setResults(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Search is unavailable right now.");
          setResults(null);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open]);

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  const totalResults = results
    ? results.nfts.length + results.collections.length + results.accounts.length
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search Frani Mint</DialogTitle>
        <DialogDescription className="sr-only">
          Search for works, collections, and creators across the marketplace.
        </DialogDescription>
        <div className="flex items-center gap-3 border-b border-border/70 px-5 py-4 pr-12">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search works, collections, or creators…"
            className="h-9 border-0 bg-transparent px-0 text-[15px] shadow-none focus-visible:ring-0"
            aria-label="Search Frani Mint"
            onKeyDown={(e) => {
              if (e.key === "Enter" && results?.nfts[0]) go(`/asset/${results.nfts[0].id}`);
              if (e.key === "Enter" && !results?.nfts[0] && results?.collections[0]) {
                go(`/collections/${results.collections[0].slug}`);
              }
            }}
          />
          {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" /> : null}
          <span className="kbd hidden sm:inline-flex">esc</span>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-3">
          {query.trim().length < 2 ? (
            <div className="p-2">
              <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Browse the marketplace
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {SUGGESTIONS.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => onOpenChange(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground/90 transition-colors hover:bg-accent"
                  >
                    <item.icon className="h-4 w-4 text-primary/80" />
                    {item.label}
                  </Link>
                ))}
              </div>
              <p className="mt-3 px-3 text-xs leading-relaxed text-muted-foreground">
                Search by title, collection name, creator handle, or a phrase from the work&apos;s description.
              </p>
            </div>
          ) : error ? (
            <p className="px-3 py-8 text-center text-sm text-destructive">{error}</p>
          ) : results && totalResults === 0 && !loading ? (
            <div className="px-3 py-10 text-center">
              <p className="display text-xl text-foreground">No matches for “{query.trim()}”</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Try a shorter phrase, a creator handle, or browse the live collections.
              </p>
            </div>
          ) : results ? (
            <div className="space-y-4">
              {results.nfts.length > 0 ? (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    Works
                  </p>
                  <div className="space-y-0.5">
                    {results.nfts.map((nft) => (
                      <button
                        key={nft.id}
                        type="button"
                        onClick={() => go(`/asset/${nft.id}`)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent"
                      >
                        <span className="media-shell h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border/70">
                          <NftMedia nft={nft} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{nft.name}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            {nft.collectionName}
                            {nft.collectionVerified ? <VerifiedSeal size={11} /> : null}
                            <span>·</span>
                            <span>{nft.creatorName}</span>
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {nft.listing?.status === "active" ? formatUct(nft.listing.price) : "Unlisted"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {results.collections.length > 0 ? (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    Collections
                  </p>
                  <div className="space-y-0.5">
                    {results.collections.map((collection) => (
                      <button
                        key={collection.id}
                        type="button"
                        onClick={() => go(`/collections/${collection.slug}`)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent"
                      >
                        <span className="media-shell h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border/70">
                          <GenerativeArt
                            seed={hashString(collection.id) % 2_000_000_000 || 1}
                            style="aperture"
                            palette="champagne"
                            title={collection.name}
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 truncate text-sm font-medium text-foreground">
                            {collection.name}
                            {collection.verified ? <VerifiedSeal size={12} /> : null}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {collection.stats.items} works · {collection.category} · by {collection.creatorName}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {results.accounts.length > 0 ? (
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                    Creators
                  </p>
                  <div className="space-y-0.5">
                    {results.accounts.map((person) => (
                      <button
                        key={person.chainPubkey}
                        type="button"
                        onClick={() => go(`/creators/${person.handle}`)}
                        className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-accent"
                      >
                        <Avatar name={person.displayName} src={person.avatarUrl} seed={person.chainPubkey} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 truncate text-sm font-medium text-foreground">
                            {person.displayName}
                            {person.verified ? <VerifiedSeal size={12} /> : null}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">@{person.handle}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <Link
                href={`/explore?q=${encodeURIComponent(query.trim())}`}
                onClick={() => onOpenChange(false)}
                className="flex items-center justify-between rounded-xl border border-border/70 px-3.5 py-2.5 text-xs font-medium text-primary transition-colors hover:border-primary/40 hover:text-foreground"
              >
                View all matches in Explore
                <span className="inline-flex items-center gap-1">Open search <Search className="h-3 w-3" /></span>
              </Link>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
