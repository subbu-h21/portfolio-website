import type { Metadata } from "next";
import { Hedvig_Letters_Serif } from "next/font/google";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/shared/ThemeProvider";
import { SmoothScroll } from "@/components/shared/SmoothScroll";
import { RevealObserver } from "@/components/shared/RevealObserver";
import { Toaster } from "@/components/ui/sonner";
import { siteConfig } from "@/lib/data";
import "./globals.css";
import "./base.css";
import "./hero.css";
import "./sections.css";

const hedvig = Hedvig_Letters_Serif({
  subsets: ["latin"],
  variable: "--font-hedvig",
  display: "swap",
  weight: "400",
  fallback: ["Georgia", "ui-serif", "serif"],
});

const geist = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist",
  display: "swap",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: {
    default: siteConfig.title,
    template: `%s — Subramanya Hegde`,
  },
  description: siteConfig.description,
  keywords: [
    "Subramanya Hegde",
    "Full-Stack Developer",
    "MERN Stack",
    "Python Developer",
    "React",
    "Node.js",
    "Portfolio",
    "VIT Vellore",
  ],
  authors: [{ name: "Subramanya Hegde", url: siteConfig.url }],
  creator: "Subramanya Hegde",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteConfig.url,
    title: siteConfig.title,
    description: siteConfig.description,
    siteName: siteConfig.name,
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  metadataBase: new URL(siteConfig.url),
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${hedvig.variable} ${geist.variable} ${geistMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js')",
          }}
        />
      </head>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          forcedTheme="light"
        >
          <SmoothScroll>
            {children}
          </SmoothScroll>
          <RevealObserver />
          <Toaster position="bottom-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
