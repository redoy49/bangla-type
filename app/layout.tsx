import type { Metadata } from "next";
import {
  Geist_Mono,
  Hind_Siliguri,
  JetBrains_Mono,
  Noto_Sans_Bengali,
  Noto_Serif_Bengali,
  Roboto,
  Roboto_Mono,
} from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";
import Header from "@/components/Header";

const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const robotoMono = Roboto_Mono({
  variable: "--font-english-roboto-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-english-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const robotoSans = Roboto({
  variable: "--font-english-roboto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const solaimanLipi = localFont({
  src: [
    { path: "../public/fonts/SolaimanLipi_22-02-2012.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/SolaimanLipi_Bold_10-03-12.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-bangla-solaimani",
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bangla",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

const hindSiliguri = Hind_Siliguri({
  variable: "--font-bangla-siliguri",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

const notoSerifBengali = Noto_Serif_Bengali({
  variable: "--font-bangla-serif",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BanglaType — Bangla & English Typing Test",
  description:
    "A fast, Unicode-safe typing test for English and Bangla (Bijoy Bayanno & Avro Phonetic), with real-time WPM, live mechanical keycap deck, leaderboard, and 1v1 races.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistMono.variable} ${robotoMono.variable} ${jetbrainsMono.variable} ${robotoSans.variable} ${solaimanLipi.variable} ${notoBengali.variable} ${hindSiliguri.variable} ${notoSerifBengali.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg text-text">
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[60rem] h-[60rem] rounded-full bg-accent/[0.07] blur-[120px]" />
        </div>
        {ADSENSE_CLIENT_ID && (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        )}
        <ThemeProvider>
          <Header />
          <main className="flex-1 flex flex-col">{children}</main>
        </ThemeProvider>
      </body>
    </html>
  );
}
