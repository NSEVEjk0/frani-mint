import Link from "next/link";
import { BrandMark } from "@/components/logo";
import { ApertureOrnament } from "@/components/aperture-ornament";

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
      { href: "/agents", label: "Agent access and API" },
      { href: "/docs#security", label: "Security model" },
      { href: "/api/registry", label: "Registry public key" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-border/70 bg-[linear-gradient(180deg,#f7f2e7_0%,#eee6d6_100%)]">
      <div className="twill pointer-events-none absolute inset-0 opacity-80" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent" />
      <div className="pointer-events-none absolute -bottom-32 right-[-6rem] text-primary/[0.08]">
        <ApertureOrnament size={480} spin={false} />
      </div>
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-petrol/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full bg-plum/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.35fr_2fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label="Frani Mint home">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-primary/30 bg-[linear-gradient(145deg,rgba(247,234,210,0.95),rgba(228,201,156,0.8))] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_-16px_rgba(124,83,41,0.5)]">
                <BrandMark size={28} className="text-primary" />
              </span>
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
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/70 px-3 py-1.5 text-[11px] text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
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
