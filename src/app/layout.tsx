import type { Metadata, Viewport } from "next";
import { Fraunces, Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AmbientBackground } from "@/components/ambient-background";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { OnboardingGate } from "@/components/onboarding-gate";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { APP_DESCRIPTION, APP_NAME, APP_TAGLINE, APP_URL } from "@/lib/shared/constants";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-accent",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: `${APP_NAME} — ${APP_TAGLINE}`,
    template: `%s · ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  applicationName: APP_NAME,
  keywords: [
    "Unicity",
    "NFT marketplace",
    "digital collectibles",
    "generative art",
    "creator royalties",
    "UCT",
    "provenance",
    "self-custodial wallet",
  ],
  authors: [{ name: "CRYPTFRANI" }],
  creator: "CRYPTFRANI",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    siteName: APP_NAME,
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description: APP_DESCRIPTION,
    images: [
      {
        url: "/api/og?kind=Unicity%20collectibles&title=Art%20that%20carries%20its%20own%20provenance&subtitle=Mint%2C%20collect%2C%20and%20settle%20in%20UCT%20on%20Unicity.",
        width: 1200,
        height: 630,
        alt: "Frani Mint — collectible art with verifiable provenance on Unicity",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} — ${APP_TAGLINE}`,
    description: APP_DESCRIPTION,
    images: [
      "/api/og?kind=Unicity%20collectibles&title=Art%20that%20carries%20its%20own%20provenance&subtitle=Mint%2C%20collect%2C%20and%20settle%20in%20UCT%20on%20Unicity.",
    ],
  },
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#f5f0e5",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: APP_NAME,
  url: APP_URL,
  description: APP_DESCRIPTION,
  founder: { "@type": "Person", name: "Itachi", alternateName: "CRYPTFRANI" },
  sameAs: ["https://github.com/NSEVEjk0/frani-mint"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${fraunces.variable} ${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground">
        <WalletProvider>
          <AmbientBackground />
          <div className="relative z-10 flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          <OnboardingGate />
          <Toaster
            position="bottom-right"
            theme="dark"
            closeButton
            toastOptions={{
              style: {
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                color: "hsl(var(--foreground))",
                fontFamily: "var(--font-sans)",
              },
            }}
          />
        </WalletProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
      </body>
    </html>
  );
}
