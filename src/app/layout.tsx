import type { Metadata } from "next";
import {
  Space_Grotesk,
  Bricolage_Grotesque,
  Space_Mono,
} from "next/font/google";
import "./globals.css";
import { defaultLocale } from "@/lib/i18n";
import { site } from "@/content/site";
import { ThemeProvider } from "@/components/theme-provider";
import { BackgroundMesh } from "@/components/background-mesh";
import { SiteHeader } from "@/components/layout/site-header";
import { Analytics } from "@vercel/analytics/next";

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-sans",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

const spaceMono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s · ${site.name}` },
  openGraph: { type: "website", siteName: site.name, locale: "en" },
  twitter: { card: "summary_large_image" },
};

// Page layout (container, footer) lives in each route: the gallery pages use a
// centred column, experiments like /brain use the full viewport.
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={defaultLocale} suppressHydrationWarning>
      <body
        className={`${bricolageGrotesque.variable} ${spaceGrotesk.variable} ${spaceMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <BackgroundMesh />
          <SiteHeader />
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
