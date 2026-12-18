import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, VT323 } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

const lcd = VT323({
  variable: "--font-lcd-face",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LightKey: solar unlock codes that arrive with the payment",
  description:
    "Any shop agent can sell unlock codes for pay-as-you-go solar kits from one float. The code is the secret that completes the Fiber payment, so the agent's money leaves only when the code arrives.",
};

export const viewport: Viewport = {
  themeColor: "#17163a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${lcd.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
