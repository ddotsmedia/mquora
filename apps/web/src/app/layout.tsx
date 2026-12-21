import { ReactNode } from "react";
import { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { sansFont, malayalamFont } from "@/lib/fonts";
import { InstallPrompt } from "@/components/install-prompt";
import { Navbar } from "@/components/navbar";
import { SiteFooter } from "@/components/site-footer";
import { PublicOnly } from "@/components/public-only";
import { BottomNav } from "@/components/bottom-nav";
import { Toaster } from "sonner";
import { Providers } from "@/components/providers";
import { GoogleOneTap } from "@/components/google-one-tap";
import "./globals.css";
import { siteOrigin } from "@/lib/site";
import { ALL_TOPIC_KEYWORDS } from "@/lib/seo-keywords";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  // Let search engines and AI answer engines quote pages in full, and show large images.
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 } },
  title: "askvyo — Malayalam Q&A (മലയാളം ചോദ്യോത്തരം) Community",
  appleWebApp: { capable: true, title: "askvyo", statusBarStyle: "default" },
  description: "Ask questions in Malayalam, get answers from Kerala and Gulf Malayalis. NORKA, PSC, Gulf jobs, health, farming and more — in Malayalam, English or Manglish.",
  keywords: [
    ...ALL_TOPIC_KEYWORDS,
    'Malayalam Q&A', 'Malayalam questions', 'Malayalam questions and answers', 'Malayalam Q&A community',
    'Kerala questions', 'UAE Malayalam questions', 'Gulf Malayali Q&A', 'NRI questions Malayalam',
    'askvyo', 'Kerala knowledge community', 'ചോദ്യങ്ങൾ', 'ചോദ്യോത്തരം', 'Malayalam answers', 'Kerala community',
    'ask questions in Malayalam', 'Manglish questions and answers', 'Malayalam knowledge sharing community',
    'Malayalam Q&A for NRIs', 'Kerala community questions', 'Malayalam questions online',
    // Enquiry-style phrases people type when they need an answer
    'how to ask a question in Malayalam', 'ask a question online Malayalam', 'Malayalam forum', 'Kerala forum',
    'Gulf Malayali forum', 'Malayalam doubts answered', 'Kerala doubts', 'Malayalam FAQ', 'Malayalam knowledge base',
    'Malayalam question answer website', 'ചോദ്യം ചോദിക്കുക', 'മലയാളം ചോദ്യോത്തരം', 'ചോദ്യോത്തരങ്ങൾ', 'സംശയങ്ങൾ',
    'Kerala job questions', 'UAE job questions Malayalam', 'Gulf job questions Malayalam', 'UAE visa questions Malayalam',
    'Kerala health questions', 'Ayurveda questions Malayalam', 'Malayalam recipe questions', 'Kerala travel questions',
    'Kerala education questions', 'Malayalam language questions', 'Manglish question', 'Manglish answers',
    'Kerala money and business questions', 'UAE Malayalam community questions',
    // Location and niche enquiry phrases (Gulf countries, Kerala districts, everyday questions)
    'Malayalam questions Dubai', 'Malayalam questions Abu Dhabi', 'Malayalam questions Sharjah', 'Malayalam questions Qatar',
    'Malayalam questions Saudi Arabia', 'Malayalam questions Oman', 'Malayalam questions Kuwait', 'Malayalam questions Bahrain',
    'Malayalam questions Kochi', 'Malayalam questions Thiruvananthapuram', 'Malayalam questions Kozhikode', 'Malayalam questions Thrissur',
    'Kerala Gulf questions and answers', 'Gulf Malayalee questions and answers', 'Malayalam Q&A for Gulf workers',
    'best Malayalam Q&A website', 'free Malayalam Q&A platform', 'Malayalam question and answer platform',
    'Malayalam queries answered online', 'Manglish Q&A community', 'Kerala recipe questions in Malayalam',
    'Malayalam tech questions', 'Malayalam education questions and answers', 'Malayalam Ayurveda Q&A', 'Malayalam travel questions Kerala',
    'Kerala business questions Malayalam', 'Malayalam questions for students', 'Malayalam questions for parents',
    'Malayalam legal questions Kerala', 'Malayalam questions about UAE laws', 'Kerala government schemes questions',
  ],
  openGraph: {
    title: "askvyo",
    description: "A Malayalam-first knowledge community",
    type: "website",
    siteName: "askvyo",
    locale: "ml_IN",
    alternateLocale: "en_IN",
  },
  twitter: { card: "summary_large_image", site: "@askvyo" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1F6B45" },
    { media: "(prefers-color-scheme: dark)", color: "#0D1712" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Read the nonce injected by middleware so inline scripts pass the strict-dynamic CSP.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Privacy-friendly analytics — Umami; no cookies, GDPR-safe */}
        {process.env.NEXT_PUBLIC_UMAMI_URL && process.env.NEXT_PUBLIC_UMAMI_ID && (
          <script
            nonce={nonce}
            defer
            src={`${process.env.NEXT_PUBLIC_UMAMI_URL}/script.js`}
            data-website-id={process.env.NEXT_PUBLIC_UMAMI_ID}
          />
        )}
        <script
          nonce={nonce}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebSite",
                  "@id": `${siteOrigin()}/#website`,
                  name: "askvyo",
                  url: siteOrigin(),
                  inLanguage: ["ml", "en"],
                  publisher: { "@id": `${siteOrigin()}/#organization` },
                  potentialAction: {
                    "@type": "SearchAction",
                    target: `${siteOrigin()}/search?q={search_term_string}`,
                    "query-input": "required name=search_term_string",
                  },
                },
                {
                  "@type": "Organization",
                  "@id": `${siteOrigin()}/#organization`,
                  name: "askvyo",
                  url: siteOrigin(),
                  logo: `${siteOrigin()}/icon.svg`,
                  description: "Malayalam-first question and answer community for Kerala and Gulf Malayalis.",
                  knowsLanguage: ["ml", "en"],
                  areaServed: ["Kerala, India", "United Arab Emirates", "Gulf countries"],
                },
              ],
            }),
          }}
        />
      </head>
      <body className={`${sansFont.variable} ${malayalamFont.variable} font-sans bg-[var(--bg)] text-[var(--text)] min-h-screen`}>
        <a href="#main-content" className="skip-link">Skip to content</a>
        <Providers>
          <PublicOnly><Navbar /></PublicOnly>
          <GoogleOneTap />
          <main id="main-content" className="pb-[env(safe-area-inset-bottom,0px)] md:pb-0">{children}</main>
          <PublicOnly><SiteFooter className="pb-16 md:pb-0" /></PublicOnly>
          <PublicOnly><BottomNav /></PublicOnly>
          <InstallPrompt />
          <Toaster richColors position="top-center" />
        </Providers>
      </body>
    </html>
  );
}