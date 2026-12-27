import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  Fingerprint,
  Gavel,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Learn how Frani Mint works: self-custodial Unicity wallets, signed creation manifests, UCT settlement, creator royalties, auctions and offers, and independent certificate verification.",
};

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "wallet", label: "Wallet and identity" },
  { id: "creating", label: "Creating and minting" },
  { id: "collecting", label: "Buying and offers" },
  { id: "auctions", label: "Auctions" },
  { id: "royalties", label: "Fees and royalties" },
  { id: "provenance", label: "Provenance certificates" },
  { id: "security", label: "Security model" },
  { id: "faq", label: "Questions" },
];

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border/60 pt-12">
      <p className="mb-3 inline-flex items-center gap-2.5">
        <span className="h-px w-7 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
        <span className="h-1 w-1 rotate-45 bg-primary/90" />
        <span className="eyebrow">{eyebrow}</span>
      </p>
      <h2 className="display text-[2rem] leading-tight text-foreground sm:text-[2.5rem]">{title}</h2>
      <div className="mt-5 space-y-5 text-[15px] leading-[1.85] text-muted-foreground">{children}</div>
    </section>
  );
}

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="mb-12 max-w-3xl">
        <p className="mb-4 inline-flex items-center gap-2.5">
          <span className="h-px w-8 bg-gradient-to-r from-primary via-ember-light/80 to-petrol-light/70" />
          <span className="h-1 w-1 rotate-45 bg-primary/90" />
          <span className="eyebrow">Documentation</span>
        </p>
        <h1 className="display text-[2.7rem] leading-[1.02] text-foreground sm:text-[4rem]">
          A marketplace you can
          <br className="hidden sm:block" />{" "}
          <span className="display-italic text-foil text-[1.08em] leading-[0.9]">read all the way through</span>.
        </h1>
        <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
          This guide explains how Frani Mint works in practice: how wallets and signatures protect your account, how
          publishing and ownership are recorded, how checkout and royalties move UCT, and how to verify any certificate
          without trusting our interface.
        </p>
      </div>

      <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow mb-3">On this page</p>
          <nav className="space-y-1" aria-label="Documentation sections">
            {SECTIONS.map((section, index) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
              >
                <span className="font-mono text-[10px] text-primary/70">{String(index + 1).padStart(2, "0")}</span>
                {section.label}
              </a>
            ))}
          </nav>
          <div className="mt-6 rounded-2xl border border-border/70 bg-card/45 p-4">
            <p className="text-xs font-medium text-foreground">Verify a record now</p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
              Paste an asset ID or upload a certificate file to inspect its signatures and live ownership.
            </p>
            <Button asChild size="sm" variant="outline" className="mt-3 w-full gap-1.5">
              <Link href="/verify"><FileCheck2 className="h-3.5 w-3.5" /> Open verifier</Link>
            </Button>
          </div>
        </aside>

        <div className="min-w-0 space-y-12">
          <Section id="overview" eyebrow="01 · Overview" title="A studio and a market in one place.">
            <p>
              Frani Mint is a self-custodial application for creating and collecting digital works on Unicity testnet2.
              Creators publish collections, mint single works or numbered editions, and choose how each work reaches
              collectors: a fixed price, a timed auction, or open offers. Collectors browse the public catalogue,
              settle purchases in UCT directly from their own wallets, and receive a registered ownership record.
            </p>
            <p>
              The product has three connected layers. The <span className="text-foreground">browser wallet</span> holds
              your Unicity keys and signs every request. The <span className="text-foreground">Frani Mint registry</span>{" "}
              stores collections, assets, listings, bids, offers, orders, and a complete transfer ledger. The{" "}
              <span className="text-foreground">provenance certificate</span> packages the creator&apos;s manifest and
              the registry&apos;s countersignature so ownership can be checked by anyone.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { icon: Sparkles, title: "Create", body: "Publish collections and mint uploaded, generative, AI-assisted, moving-image, or audio work." },
                { icon: Gavel, title: "Trade", body: "List at a fixed price, run an auction with reserve and buyout, or negotiate through offers." },
                { icon: Fingerprint, title: "Verify", body: "Every mint and sale extends a signed chain that can be checked offline." },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-border/70 bg-card/40 p-4">
                  <item.icon className="h-4 w-4 text-primary" />
                  <p className="mt-3 text-sm font-medium text-foreground">{item.title}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
            <p className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-sm leading-relaxed">
              <span className="font-medium text-amber-100/90">Testnet notice.</span> Frani Mint currently runs on
              Unicity testnet2. Testnet UCT carries no monetary value, and works minted here are intended for collecting,
              exhibition, and exercising the full wallet and provenance flow.
            </p>
          </Section>

          <Section id="wallet" eyebrow="02 · Wallet and identity" title="Your keys stay with you.">
            <p>
              A Frani Mint account is a Unicity wallet, not an email and password combination. Two paths are available.
              You can connect an existing Unicity wallet through Sphere Connect, where your extension or Unicity browser
              approves every signature and transfer. Alternatively, you can create a browser wallet on this device or
              import a 12 or 24 word recovery phrase. Browser wallets are encrypted with a password you choose; the
              encrypted record lives in local browser storage, and your recovery phrase is never transmitted to our
              servers.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-card/40 p-5">
                <KeyRound className="h-4 w-4 text-primary" />
                <p className="mt-3 text-sm font-medium text-foreground">Browser wallet on this device</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Create a fresh wallet, back up the twelve recovery words, and unlock with a password whenever you
                  return. The wallet can sign requests without a network round-trip and can self-mint testnet UCT from
                  the wallet menu.
                </p>
              </div>
              <div className="rounded-2xl border border-border/70 bg-card/40 p-5">
                <Wallet className="h-4 w-4 text-primary" />
                <p className="mt-3 text-sm font-medium text-foreground">Existing wallet via Sphere Connect</p>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Keep custody inside the Unicity wallet you already use. Frani Mint requests identity, balance,
                  transfer, signing, and testnet mint permissions; every sensitive action requires an explicit approval
                  in your wallet.
                </p>
              </div>
            </div>
            <p>
              Signing in is separate from moving money. When you connect or unlock a wallet, Frani Mint asks it to sign
              a human-readable challenge containing a one-time nonce, your address, and an expiry. The server recovers
              your public key from that signature, confirms it matches the wallet you claim, and issues a signed
              session cookie valid for up to thirty days. Signing the challenge does not transfer funds or move any
              collectible.
            </p>
          </Section>

          <Section id="creating" eyebrow="03 · Creating and minting" title="From idea to signed edition.">
            <p>
              Every work belongs to a collection. A collection carries a name, a description, a category, optional
              imagery, links, and a creator royalty percentage between 0% and 15%. Before minting, you can create as many
              collections as your practice needs. Each receives its own public page with floor price, volume, owners,
              traits, and activity.
            </p>
            <p>
              The creation flow has four steps. First, choose the collection. Second, prepare the artwork: upload a
              JPEG, PNG, or WebP image, compose a deterministic generative piece from one of six series and six
              palettes, generate an image through AI Horde, or link an externally hosted video or audio file. Third,
              add the title, description, edition size, and any custom traits. Fourth, review the manifest and sign it
              with your wallet.
            </p>
            <p>
              Frani Mint computes a media digest for uploaded files, image links, and generative parameter sets. It
              builds a metadata document containing the work&apos;s title, description, collection, edition, traits, and
              creator identity, then hashes that document. Your wallet signs a readable creation manifest that includes
              both digests. When the transaction completes, the registry stores each copy with its own token ID,
              edition number, metadata digest, and countersigned mint transfer. Numbered editions receive an edition
              trait; generative editions also derive a unique seed and trait set for each copy.
            </p>
          </Section>

          <Section id="collecting" eyebrow="04 · Buying and offers" title="Checkout that shows every leg.">
            <p>
              Buying a fixed-price work starts a checkout for that specific asset. The work is reserved for twenty
              minutes while you review the order. The checkout lists every UCT transfer the sale requires: seller
              proceeds, the creator royalty when the creator is not the seller, and any platform fee when configured.
              During launch the platform fee is 0%.
            </p>
            <p>
              When you press the payment button, your wallet sends each listed amount directly to its recipient address.
              The browser records each transfer reference as it returns, so an interrupted checkout resumes from the
              remaining legs rather than paying twice. Once every leg has been submitted, your wallet signs a settlement
              receipt that names the order, asset, amounts, recipients, and transfer references. The registry verifies
              that receipt against your key, transfers ownership, marks the listing sold, closes competing offers, and
              appends a countersigned transfer to the work&apos;s provenance chain.
            </p>
            <p>
              Offers let collectors propose a price at any time, whether or not a work is listed. An offer names an
              amount, an expiry of one to seven days, and an optional note. Owners can accept or decline pending offers;
              bidders can withdraw before a response. Accepting an offer creates a 24-hour checkout for the bidder and
              temporarily reserves any active listing. If payment does not complete in time, the checkout expires, the
              offer closes, and the listing returns to the market automatically.
            </p>
            <p>
              If a sale begins while another offer is already pending, the pending offers remain visible but cannot be
              accepted until the active checkout ends. When a sale completes, all remaining pending offers on that work
              are declined.
            </p>
          </Section>

          <Section id="auctions" eyebrow="05 · Auctions" title="Time, reserve, and an honest clock.">
            <p>
              Any work can be listed as a timed auction from one hour to fourteen days. The creator sets a starting
              bid, an optional private reserve, an optional buyout price, and an optional minimum increment. The default
              increment is five percent of the starting bid, with a floor of 0.01 UCT. Bidders see whether the reserve
              has been met but never see the reserve amount itself.
            </p>
            <p>
              Each bid is signed by the bidder&apos;s wallet and must meet the current minimum next bid. Bidding has no
              immediate payment: funds stay in the bidder&apos;s wallet until the auction closes and they win. If a bid
              arrives during the final five minutes, the auction extends by five minutes from its previous closing time. The rule can
              repeat, so the closing price always reflects a real chance for rivals to respond.
            </p>
            <p>
              When the timer ends, the registry closes the auction. If there are no bids, or the highest bid is below
              the reserve, the listing ends without a sale and the work returns to its owner. Otherwise the highest
              bidder receives a 24-hour checkout at their winning amount. Completing that checkout transfers ownership;
              failing to complete it ends the listing without a sale. A buyout purchases the work immediately at the
              stated price and ends the auction; if that checkout is cancelled before payment, the auction resumes while
              time remains.
            </p>
          </Section>

          <Section id="royalties" eyebrow="06 · Fees and royalties" title="Clear numbers, paid in the same checkout.">
            <p>
              Frani Mint charges no marketplace fee during launch. A configurable platform fee exists in the protocol
              for future operations; it is currently set to 0% and always appears as its own explicit leg when enabled.
              Nothing is deducted invisibly from seller proceeds.
            </p>
            <p>
              Creators set a royalty between 0% and 15% at the collection level. The royalty is recorded on each work at
              mint and snapshotted onto each listing. When a work resells and the creator is not the seller, the buyer&apos;s
              checkout includes a creator royalty leg paid directly to the creator&apos;s Unicity address in the same
              settlement as the seller&apos;s proceeds. When the creator sells their own work, the royalty simply remains
              part of their proceeds rather than creating a second transfer to themselves.
            </p>
            <p>
              All calculations happen in integer base units at 18 decimal places, so splits never drift by rounding.
              Prices accept up to six decimal places for readability. For any sale, the sum of all payment legs equals
              the order total exactly.
            </p>
          </Section>

          <Section id="provenance" eyebrow="07 · Provenance certificates" title="A record that leaves with the work.">
            <p>
              Every work on Frani Mint has a provenance certificate available from its page. The certificate is a JSON
              document with five parts: the subject (work identity, edition, traits, media digest, metadata digest, and
              the full metadata object), the creator manifest and signature, the current owner and complete transfer
              chain, the registry identity and public key, and the registry countersignature over the whole document.
            </p>
            <p>
              Verification is deliberately local-first. The creator&apos;s signature proves the manifest came from the
              wallet that created the work. Recomputing SHA-256 over the canonical metadata proves the metadata was not
              altered after signing, and the manifest&apos;s media and metadata digests must match the master values in
              that metadata. Each transfer carries a registry countersignature tying its sender, recipient, price, and
              reference together; the final transfer must point to the owner named on the certificate. Finally, the
              registry signature covers the complete unsigned certificate, including the transfer chain and the issuer
              timestamp.
            </p>
            <div className="rounded-2xl border border-border/70 bg-card/45 p-5">
              <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" /> How to verify independently
              </p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                <li>Download the certificate from any work page, or generate it at /api/nfts/&lt;id&gt;/certificate.</li>
                <li>Open /verify and upload the file, or run <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[12px] text-foreground">npm run verify:cert -- path/to/certificate.json</code> from the repository.</li>
                <li>Confirm that the registry public key matches the key published at /api/registry and in the repository documentation.</li>
                <li>Review each check: registry signature, creator signature, hashes and transfer chain, and live registry match.</li>
              </ol>
            </div>
            <p>
              The live-registry check is intentionally separate from cryptographic validity. A certificate can be
              perfectly signed yet out of date because the work changed hands later. The verifier reports both facts so
              you can distinguish an authentic historical record from the current ownership state.
            </p>
          </Section>

          <Section id="security" eyebrow="08 · Security model" title="What protects your account and your work.">
            <p>
              Authentication uses secp256k1 wallet signatures over single-use, expiring challenges. Sessions are carried
              in signed, HTTP-only cookies valid for up to thirty days, and every authenticated mutation requires a
              matching CSRF token plus a same-origin check. Browser wallet records are encrypted with a password through
              the Sphere SDK; recovery phrases exist only in memory when shown and are never uploaded. Server secrets,
              including the registry signing key and session secret, are supplied through environment variables and never
              shipped to the browser.
            </p>
            <p>
              Ownership and listing rules are enforced on the server from authenticated keys. A request cannot list a
              work the signer does not own, accept an offer on someone else&apos;s work, bid on their own auction, or
              confirm a checkout started by another wallet. Every listing, cancellation, bid, offer acceptance, mint, and
              settlement is verified against the signer&apos;s recovered public key before the registry changes.
            </p>
            <p>
              A few limits are worth stating plainly. Frani Mint runs on testnet and its ownership ledger is a
              server-operated registry rather than a layer-one NFT token standard; the provenance signatures make that
              registry auditable, but they do not make the service immune to operator error. Payment confirmations record
              wallet transfer references supplied by the buyer, which is appropriate for a testnet settlement flow but
              would need independent chain verification for a production financial system. The codebase has not
              undergone a third-party security audit. Treat this deployment as a complete, carefully engineered testnet
              product and review the architecture before adapting it for mainnet value.
            </p>
            <p>
              For wallet hygiene: use a dedicated password, keep your recovery phrase offline, lock your wallet when
              leaving a shared device, and verify that the site address is correct before approving any transfer. Frani
              Mint will never contact you to ask for a recovery phrase or wallet password.
            </p>
          </Section>

          <Section id="faq" eyebrow="09 · Questions" title="Short answers to practical questions.">
            <div className="space-y-4">
              {[
                {
                  q: "Do I need UCT to create an account?",
                  a: "No. Creating or connecting a wallet, browsing, saving works, and publishing a mint are free. You only need UCT to buy or bid on work. On testnet, a browser wallet can mint 100 test UCT from the wallet menu.",
                },
                {
                  q: "Where are my images stored?",
                  a: "Uploaded images are downscaled in the browser, converted to a web-optimized format, and stored content-addressed in the registry database, served from /api/media with immutable caching. Generative works are rendered from deterministic parameters, and external video or audio remains at the address you provide.",
                },
                {
                  q: "What happens if I close the checkout before finishing?",
                  a: "The page saves each transfer reference on your device. Reopening the checkout resumes from the remaining legs, and the confirmation step never sends funds again. The order expires after twenty minutes; an auction winner has twenty-four hours.",
                },
                {
                  q: "Can a creator change royalty terms later?",
                  a: "Royalty terms are snapshotted on each work at mint and again on each listing. Editing a collection's default royalty affects future mints; works already minted keep the royalty recorded when they were created, and sales already agreed keep the terms in their signed order.",
                },
                {
                  q: "Can I move a work out of Frani Mint?",
                  a: "Ownership in this release is recorded in the Frani Mint registry, and the certificate evidences that record. Exporting a work to an external market would require a portable token standard or a verified registry bridge, which is intentionally out of scope for the testnet release.",
                },
                {
                  q: "Is every sale final?",
                  a: "Once a buyer confirms settlement, ownership transfers and the sale is final in the registry. If a buyer sends UCT and never completes confirmation, the transfer remains visible in their wallet history. Contact the seller directly on Unicity using the address shown on the work page or their profile so the registry can be reconciled. This is another reason mainnet adoption should add automatic chain verification.",
                },
              ].map((item) => (
                <details key={item.q} className="group rounded-2xl border border-border/70 bg-card/40 p-5 open:bg-card/60">
                  <summary className="cursor-pointer list-none text-sm font-medium text-foreground marker:hidden">
                    <span className="flex items-center justify-between gap-3">
                      {item.q}
                      <span className="text-primary transition-transform group-open:rotate-45">+</span>
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </details>
              ))}
            </div>
          </Section>

          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-border/70 bg-card/40 p-6 sm:flex-row sm:items-center sm:p-8">
            <div>
              <p className="eyebrow mb-2">Ready to try it?</p>
              <p className="display text-2xl text-foreground">Connect a wallet, or verify a record first.</p>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Everything described here is live on the marketplace. Begin with a work you like, open its certificate,
                and read the record for yourself.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button asChild variant="outline" className="gap-2"><Link href="/verify"><FileCheck2 className="h-4 w-4" /> Verify a certificate</Link></Button>
              <Button asChild className="gap-2"><Link href="/explore">Explore works <ArrowRight className="h-4 w-4" /></Link></Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
