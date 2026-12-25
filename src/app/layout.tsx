import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { ToastProvider } from "@/components/ui/Toast";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "MedClear AI", template: "%s | MedClear AI" },
  description: "Prior authorization with cited AI checks, human decisions on risky cases, and a tamper-evident ledger.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plex.variable} ${plexMono.variable} antialiased`}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:absolute">Skip to content</a>
        <StoreProvider>
          <ToastProvider>
            <Navbar />
            <main id="main" className="flex-1">{children}</main>
            <footer className="border-t border-line bg-white">
              <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-ink-soft sm:flex-row sm:justify-between sm:px-6 lg:px-8">
                <p>Synthetic demo data. Not medical advice.</p>
                <p className="font-medium text-ink">AI can approve, return, or escalate. Only a human can deny.</p>
              </div>
            </footer>
          </ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
