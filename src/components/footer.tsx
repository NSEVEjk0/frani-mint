import Link from "next/link";
import { BrandMark } from "@/components/logo";

const COLUMNS = [
  {
    title: "Marketplace",
    links: [
      { href: "/explore", label: "Explore works" },
      { href: "/auctions", label: "Live auctions" },
      { href: "/collections", label: "Collections" },
      { href: "/creators", label: "Creators" },
      { href: "/activity", label: "Marketplace activity" },
    ],
  },
  {
    title: "Create",
    links: [
      { href: "/studio", label: "Creator studio" },
      { href: "/create", label: "Mint a work" },
      { href: "/watchlist", label: "Saved works" },
      { href: "/docs#royalties", label: "Royalties and fees" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/docs#provenance", label: "Provenance certificates" },
      { href: "/verify", label: "Verify a certificate" },
      { href: "/docs#security", label: "Security model" },
      { href: "/api/registry", label: "Registry public key" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border/60 bg-[#090807]/70">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_2fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label="Frani Mint home">
              <BrandMark size={34} className="text-primary" />
              <span className="flex flex-col leading-none">
                <span className="text-lg font-semibold tracking-[0.06em]" style={{ fontFamily: "var(--font-display)" }}>
                  FRANI MINT
                </span>
                <span className="mt-1 text-[9px] uppercase tracking-[0.28em] text-muted-foreground">
                  Collectibles on Unicity
                </span>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Frani Mint is a self-custodial studio and marketplace for digital collectibles on Unicity. Creators mint
              signed editions with permanent metadata, collectors settle purchases directly in UCT, and every transfer
              extends a provenance record that anyone can verify.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 py-1.5 text-[11px] text-muted-foreground">
              <span className="status-dot" />
              Operating on Unicity testnet2 · UCT settlement
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <p className="eyebrow mb-4">{column.title}</p>
                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Frani Mint. Created by CRYPTFRANI. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/docs" className="transition-colors hover:text-foreground">Documentation</Link>
            <Link href="/terms" className="transition-colors hover:text-foreground">Terms</Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">Privacy</Link>
            <a href="https://github.com/NSEVEjk0/frani-mint" target="_blank" rel="noreferrer" className="transition-colors hover:text-foreground">
              GitHub
            </a>
          </div>
        </div>
        <p className="mt-5 max-w-3xl text-[11px] leading-relaxed text-muted-foreground/70">
          Frani Mint currently operates on Unicity testnet2. Testnet UCT carries no monetary value, and collectibles
          minted here are intended for testing, collecting, and demonstrating the Unicity collectibles model. Nothing on
          this site is financial advice.
        </p>
      </div>
    </footer>
  );
}
