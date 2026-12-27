import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms that govern use of Frani Mint on Unicity testnet2.",
};

const SECTIONS = [
  {
    title: "1. About these terms",
    body: [
      "These terms govern your use of Frani Mint, a self-custodial studio and marketplace for digital collectibles operating on Unicity testnet2. By connecting a wallet, creating a work, or using any trading feature, you agree to these terms. If you do not agree, do not use the service.",
      "Frani Mint is operated by CRYPTFRANI. References to “we,” “us,” and “our” mean the operator of this deployment. References to “you” mean the person using the service through a wallet you control.",
    ],
  },
  {
    title: "2. Testnet service",
    body: [
      "Frani Mint currently runs on Unicity testnet2. Testnet UCT is a test asset with no monetary value and no expectation of value. Testnet environments may be reset, paused, or discontinued, and records or assets on testnet should not be relied on as a store of value.",
      "You are responsible for complying with the laws that apply to you. You may not use the service where testnet participation or digital collectibles are restricted for you.",
    ],
  },
  {
    title: "3. Self-custodial wallets",
    body: [
      "Frani Mint does not take custody of your keys, recovery phrase, or wallet password. You are solely responsible for safeguarding your credentials and for every action signed by your wallet. We cannot recover a lost recovery phrase, reverse a signed UCT transfer, or restore access to a wallet whose keys are lost.",
      "When you connect an existing wallet through Sphere Connect, your wallet provider independently presents and approves each request. Your relationship with that provider is governed by its own terms.",
    ],
  },
  {
    title: "4. Accounts, profiles, and content",
    body: [
      "You may create a public profile and publish collections and works. You retain ownership of the artwork, text, and other material you upload or link. By publishing through Frani Mint, you grant us a non-exclusive licence to host, display, resize, and distribute that material as necessary to operate and promote the marketplace and its provenance records.",
      "You represent that you have the rights needed to publish your work and that it does not infringe another person's intellectual property, privacy, or other rights. You may not upload unlawful, deceptive, harassing, or malicious content, or content you have no right to sell.",
      "We may remove or restrict content and accounts that violate these terms, create legal or security risk, or interfere with the service, and we may do so without prior notice where necessary.",
    ],
  },
  {
    title: "5. Listings, offers, auctions, and settlement",
    body: [
      "Creators set their own prices, reserve prices, buyouts, listing durations, and collection royalty percentages within the limits shown in the interface. A listing becomes binding on the seller when a buyer completes checkout and the registry records the transfer.",
      "Checkout requires the buyer to submit UCT transfers directly from their wallet. Payment legs, recipients, and totals are displayed before the buyer approves them. Once a buyer signs the settlement receipt and the registry transfers ownership, the sale is final, subject to any mandatory rights under applicable law.",
      "Offers and bids are expressions of intent recorded in the registry. Accepting an offer creates a time-limited checkout for the bidder. Winning an auction creates a time-limited checkout for the highest bidder above the reserve. Failure to complete payment within the stated window may close the opportunity without a sale.",
      "If a wallet transfer is sent but the registry confirmation does not complete, the transfer remains part of your wallet history. Contact the seller directly on Unicity using the address shown on the work page or their profile so the parties can reconcile the record. On testnet, such reconciliation may require manual review.",
    ],
  },
  {
    title: "6. Fees and royalties",
    body: [
      "Frani Mint charges no marketplace fee during the launch period. A platform fee may be configured in the future and will always be disclosed as a separate line item before payment.",
      "Creator royalties are set per collection and snapshotted on each work and listing. Where a secondary sale applies, the royalty is included in the buyer's checkout and paid directly to the creator's Unicity address at the same time as the seller's proceeds.",
    ],
  },
  {
    title: "7. Provenance records",
    body: [
      "Frani Mint signs creation manifests and ownership transfers to make its registry auditable, and provides tools to verify those signatures independently. A valid signature proves that a particular key produced a particular record at a particular time. It does not guarantee the accuracy of statements made by users, the value of a work, or the absence of technical defects.",
      "The ownership ledger is operated by Frani Mint on Unicity testnet2. It is not a layer-one token standard. You should not treat a Frani Mint record as equivalent to a mainnet token or as a guarantee of transferability to an external platform.",
    ],
  },
  {
    title: "8. Disclaimers and limitation of liability",
    body: [
      "The service is provided on an “as is” and “as available” basis without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, and non-infringement. We do not warrant that the service will be uninterrupted, error-free, or free of harmful components.",
      "To the fullest extent permitted by law, the operator will not be liable for indirect, incidental, special, consequential, or punitive damages, or for loss of data, profits, or opportunity, arising from your use of the service. Our total liability for any claim relating to the service is limited to the amount you paid us in the twelve months before the event giving rise to the claim, which for a free testnet service is zero.",
      "Nothing in these terms excludes liability that cannot be excluded by law.",
    ],
  },
  {
    title: "9. Changes and termination",
    body: [
      "We may update these terms as the service evolves. Material changes will be accompanied by a revised date on this page. Continued use after an update means you accept the revised terms.",
      "We may suspend or discontinue the service, or any feature, at any time, including for maintenance, security, or testnet operational reasons. Sections that by their nature should survive termination, including content licences already granted, disclaimers, and limitations of liability, survive.",
    ],
  },
  {
    title: "10. Contact",
    body: [
      "Questions about these terms can be raised through the project repository at github.com/NSEVEjk0/frani-mint. Do not send recovery phrases, private keys, or wallet passwords in any message; no legitimate request from Frani Mint will ask for them.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <p className="eyebrow mb-4">Legal</p>
      <h1 className="display text-[2.8rem] leading-[1.02] text-foreground sm:text-[4rem]">Terms of use</h1>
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
        <Link href="/privacy" className="text-primary hover:text-foreground">Privacy policy</Link>
        <Link href="/docs" className="hover:text-foreground">Documentation</Link>
        <Link href="/" className="hover:text-foreground">Back to marketplace</Link>
      </div>
    </div>
  );
}
