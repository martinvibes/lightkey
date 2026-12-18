import type { Metadata, Viewport } from "next";
import { VT323 } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const geist = localFont({ src: "../fonts/geist.woff2", weight: "100 900", variable: "--font-geist", display: "swap" });
const geistMono = localFont({ src: "../fonts/geist-mono.woff2", weight: "100 900", variable: "--font-geist-mono", display: "swap" });
const instrument = localFont({
  src: [
    { path: "../fonts/instrument-serif.woff2", weight: "400", style: "normal" },
    { path: "../fonts/instrument-serif-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument",
  display: "swap",
});

/** Only the kit's display uses this one. */
const lcd = VT323({ variable: "--font-lcd-face", weight: "400", subsets: ["latin"], display: "swap" });

const title = "LightKey: pay for light, the code comes with it";
const description =
  "Any shop agent can sell unlock codes for pay-as-you-go solar kits from one float. The code is the secret that completes the Fiber payment, so the agent's money leaves only when the code arrives.";

export const metadata: Metadata = {
  // Link previews need absolute addresses. This is where the demo is hosted.
  metadataBase: new URL(process.env.LIGHTKEY_SITE_URL ?? "https://lightkey-production.up.railway.app"),
  title,
  description,
  openGraph: { title, description, url: "/", siteName: "LightKey", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${instrument.variable} ${lcd.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
