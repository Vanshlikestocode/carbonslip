import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Big_Shoulders({ subsets: ["latin"], variable: "--font-display", weight: ["700", "800"], adjustFontFallback: false });
const body = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-body" });
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: { default: "Carbonslip: should you pay for CBAM verification?", template: "%s | Carbonslip" },
  description: "For Indian fastener and forging exporters. See whether your real emissions beat the EU's CBAM default values before you hire a verifier.",
};
export const viewport: Viewport = { themeColor: "#ebcb5e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <Link href="/" className="mark">Carbonslip</Link>
          <nav aria-label="Main">
            <Link href="/#check">Check</Link>
            <Link href="/#price">Price</Link>
            <Link href="/method">Method</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <p>Carbonslip gives estimates. It isn&apos;t a verifier, and nothing here can go into a CBAM declaration until an EU-accredited verifier has checked it.</p>
          <p>Contains European Union data, reused under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Not linked to or endorsed by the EU.</p>
        </footer>
      </body>
    </html>
  );
}
