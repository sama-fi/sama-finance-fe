import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SessionProvider } from "@/components/wallet/session-provider";
import { QueryProvider } from "@/provider/query-provider";
import { ThemeProvider } from "@/components/shell/theme-provider";
import { ToastProvider } from "@/components/shell/toast-provider";
import { RAIL_BOOT_SCRIPT } from "@/lib/shell/rail";
import { THEME_BOOT_SCRIPT } from "@/lib/theme/theme";
import "./globals.css";

/** Registers the service worker once the page has loaded (browsers only allow it on https or localhost). */
const SW_REGISTER =
  'if("serviceWorker" in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})';

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SAMA", template: "%s · SAMA" },
  description:
    "Rotate and rebalance tokenized stocks on Solana with one signature, matched wallet to wallet at a fair reference price.",
  appleWebApp: { capable: true, title: "SAMA", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  // "cover" lets env(safe-area-inset-*) report real values on notched phones, which the bottom bar relies on.
  viewportFit: "cover",
  // Fixed scale so the page cannot be pinched smaller or wider than the screen, as in a native app.
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} group/app`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: RAIL_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SW_REGISTER }} />
      </head>
      <body>
        <ThemeProvider>
          <ToastProvider>
            <QueryProvider>
              <SessionProvider>{children}</SessionProvider>
            </QueryProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
