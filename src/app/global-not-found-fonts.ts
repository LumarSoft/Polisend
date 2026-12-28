import {
  Bricolage_Grotesque,
  Geist_Mono,
  Inter,
  Inter_Tight,
  Instrument_Serif,
} from "next/font/google";

// The landing's fonts (src/app/(site)/layout.tsx) for the site's 404, whose document is its own. Without preload: Next
// counts this page as part of every other, and the whole panel would download fonts it does not use.

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: "700",
  display: "swap",
  preload: false,
});

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
  preload: false,
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const NOT_FOUND_FONTS = `${bricolage.variable} ${interTight.variable} ${instrument.variable} ${inter.variable} ${geistMono.variable} antialiased`;
