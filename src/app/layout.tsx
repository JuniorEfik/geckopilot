import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { env } from "@/lib/env";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap", variable: "--font-mono", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: { default: "GeckoPilot — Solana Treasury Intelligence", template: "%s | GeckoPilot" },
  description: "Evidence-led Solana treasury monitoring, risk evaluation, and investigation records.",
  applicationName: "GeckoPilot"
};

export const viewport: Viewport = { themeColor: "#f3f6f8" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <SiteHeader />
          {children}
          <footer className="page-shell flex flex-col gap-4 py-8 text-sm sm:flex-row sm:items-end sm:justify-between">
            <div><p className="font-semibold">GeckoPilot</p><p className="metadata mt-1 max-w-md">Deterministic calculations with evidence attached. Financial actions require human authorization.</p></div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer" className="text-link">Market data by CoinGecko</a>
              <a href="https://solana.com/" target="_blank" rel="noreferrer" className="text-link">Solana mainnet</a>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
