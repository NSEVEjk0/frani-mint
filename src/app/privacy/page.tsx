import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Frani Mint handles wallet data, profile information, and public registry records.",
};

const SECTIONS = [
  {
    title: "1. Overview",
    body: [
      "Frani Mint is a self-custodial application. We do not ask for your name, email address, phone number, or a traditional account password, and we do not receive your recovery phrase or private keys.",
      "This policy explains what information the service does process, why it is needed, where it is stored, and what choices you have. It applies to the Frani Mint website and API on Unicity testnet2.",
    ],
  },
  {
    title: "2. Information the service processes",
    body: [
      "Wallet identity. When you connect or unlock a wallet, your browser derives your Unicity chain public key and DIRECT address. These values identify your account, route payments, and appear on public listings and provenance records. They are public by design.",
      "Signatures and challenges. Signing in sends a wallet signature over a one-time challenge. We recover your public key from that signature to authenticate the request. We do not receive the private key used to make it.",
      "Profile information. You choose what appears on your public profile: display name, handle, biography, avatar, banner, website, and X handle. This information is visible to anyone who visits your creator page.",
      "Content and metadata. Collections, titles, descriptions, traits, royalties, images, linked media addresses, listings, bids, offers, orders, and transfer records are stored in the registry. Most of this information is public; checkout payment references are visible only to the buyer and seller.",
      "Local device storage. Your browser stores a session cookie, a CSRF token cookie, an encrypted wallet record managed by the Sphere SDK, a wallet type marker, a device identifier for the Unicity wallet API, and pending checkout transfer references. Local favourites for guests are also kept in browser storage.",
      "Operational logs. Our hosting and database providers may record standard request metadata such as IP address, user agent, timestamp, and error details for security, debugging, and abuse prevention.",
    ],
  },
  {
    title: "3. How information is used",
    body: [
      "We use wallet identity and signatures to authenticate you, enforce ownership and listing rules, and record who created, sold, bought, bid on, or listed a work. We use content to display collections, works, profiles, auctions, and activity. We use local storage to keep you signed in, protect forms against cross-site request forgery, and let interrupted checkouts resume safely. We use operational logs to keep the service reliable and secure.",
      "We do not sell personal information. We do not use your wallet address or profile to build advertising profiles. There is no third-party advertising or analytics tracker on the site.",
    ],
  },
  {
    title: "4. Public blockchain and registry data",
    body: [
      "Unicity is a public network. Transfers you make through your wallet—including amounts, sender and recipient addresses, and optional memos—are visible to network participants and may be indexed by third parties. Frani Mint cannot delete on-network information once a transfer has been certified.",
      "Registry records that form part of a work's provenance, including creator and owner keys, listings, sales, and transfer references, are intentionally designed to remain verifiable. Public profile and activity information is visible to anyone, including search engines.",
    ],
  },
  {
    title: "5. Service providers and storage",
    body: [
      "Frani Mint is hosted on Vercel and uses Turso (libSQL) for its registry database. Uploaded images are stored as content-addressed records in that database and served through the application. Unicity wallet operations use the Unicity testnet2 gateway and wallet API. AI image generation, when you choose it, sends your prompt and basic request metadata to OpenRouter, which routes the request to OpenAI's GPT Image 2 model; do not include personal or sensitive information in prompts.",
      "These providers process data on our behalf under their own terms and privacy practices. Data may be processed in regions outside your own.",
    ],
  },
  {
    title: "6. Retention",
    body: [
      "Registry records are retained for the life of the testnet deployment because provenance depends on history. Authentication nonces expire after five minutes and are cleaned automatically. Sessions last up to thirty days unless you disconnect or clear your cookies. Local browser data remains until you clear it or disconnect the wallet. Operational logs are retained for a limited period appropriate to security and debugging.",
    ],
  },
  {
    title: "7. Your choices and rights",
    body: [
      "You can edit your public profile at any time from the Studio. You can disconnect your wallet, clear local browser storage, and stop using the service. To request removal or correction of public profile content, open an issue in the project repository; we will assess requests in light of the public, provenance-oriented purpose of the registry.",
      "Depending on your location, you may have rights to access, correct, delete, or restrict processing of personal information, or to object to processing. Because we do not collect contact details, we can generally only identify you through your wallet key or profile handle.",
    ],
  },
  {
    title: "8. Security",
    body: [
      "We encrypt wallet records locally with your password, authenticate actions with wallet signatures, protect mutations with CSRF tokens and origin checks, and keep server secrets in environment configuration. No system is perfectly secure. You are responsible for your device, your password, and your recovery phrase. Frani Mint will never ask you to share them.",
    ],
  },
  {
    title: "9. Children",
    body: [
      "The service is not directed to children under the age required to consent to digital services in their jurisdiction. If you believe a child has provided information through the service, contact us through the repository so the account can be reviewed.",
    ],
  },
  {
    title: "10. Changes and contact",
    body: [
      "We may update this policy as the service changes. The revised date will appear at the top of this page. Questions can be raised through github.com/NSEVEjk0/frani-mint.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="eyebrow mb-4">Legal</p>
      <h1 className="display text-[2.8rem] leading-[1.02] text-foreground sm:text-[4rem]">Privacy policy</h1>
      <p className="mt-4 text-sm text-muted-foreground">Last updated: 27 December 2026</p>
      <div className="mt-10 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.title} className="border-t border-border/60 pt-7">
            <h2 className="display text-2xl text-foreground">{section.title}</h2>
            <div className="mt-4 space-y-4 text-[15px] leading-[1.85] text-muted-foreground">
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground">
        <Link href="/terms" className="text-primary hover:text-foreground">Terms of use</Link>
        <Link href="/docs" className="hover:text-foreground">Documentation</Link>
        <Link href="/" className="hover:text-foreground">Back to marketplace</Link>
      </div>
    </div>
  );
}
