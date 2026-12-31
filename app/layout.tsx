import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

import { AmbientBackground } from "@/components/AmbientBackground";
import { ModeProvider } from "@/components/ModeProvider";
import { PrivyProvider } from "@/components/PrivyProvider";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const body = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Leash: AI Agent Spending Firewall",
    template: "%s · Leash",
  },
  description:
    "Put your AI agent's spending on a Leash: disposable, exact-amount virtual cards (Vibed white-label Cards API) screened by a deterministic spending firewall.",
  applicationName: "Leash",
  keywords: ["AI agent", "virtual card", "spending firewall", "Vibed", "Privy", "Solana", "USDC"],
};

export const viewport: Viewport = {
  themeColor: "#05070B",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
      style={{ colorScheme: "dark" }}
    >
      <body className="min-h-full font-body">
        <ModeProvider>
          <PrivyProvider>
            <AmbientBackground />
            <ToastProvider>{children}</ToastProvider>
          </PrivyProvider>
        </ModeProvider>
      </body>
    </html>
  );
}
