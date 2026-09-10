import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { ToastProvider } from "./components/Toast";
import { AuthProvider } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { QuotaProvider } from "./context/QuotaContext";
import { ServiceWorkerRegister } from "./components/pwa/ServiceWorkerRegister";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#0F172A",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://textscan.ai"),
  title: {
    default: "TextScan Studio — AI Text Detection & Forensic Telemetry",
    template: "%s · TextScan",
  },
  description: "Enterprise neural (RoBERTa) and stylometric AI content verification studio with calibrated statistical confidence.",
  manifest: "/manifest.json",
  icons: {
    icon: "/brand/icon.png",
    shortcut: "/brand/icon.png",
    apple: "/brand/icon.png",
  },
  openGraph: {
    title: "TextScan Studio — AI Text Detection & Forensic Telemetry",
    description: "Enterprise neural and stylometric text verification studio with calibrated confidence scoring.",
    url: "https://textscan.ai",
    siteName: "TextScan",
    images: [
      {
        url: "/brand/icon.png",
        width: 512,
        height: 512,
        alt: "TextScan Forensic Logo",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TextScan Studio — AI Text Detection",
    description: "Enterprise neural and stylometric AI text verification studio.",
    images: ["/brand/icon.png"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "TextScan Studio",
  url: "https://textscan.ai",
  applicationCategory: "EducationalApplication",
  operatingSystem: "All",
  description: "Enterprise neural (RoBERTa) and stylometric AI text verification studio with calibrated statistical confidence.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "Multi-model AI text detection",
    "Sentence-level token attribution",
    "Stylometric forensics & linguistics",
    "Batch document processing",
    "Signed SHA-256 PDF audit reports",
    "Zero-retention ephemeral privacy",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} antialiased`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans antialiased selection:bg-[#4F46E5] selection:text-white">
        <ToastProvider>
          <AuthProvider>
            <LanguageProvider>
              <QuotaProvider>
                <ServiceWorkerRegister />
                {children}
              </QuotaProvider>
            </LanguageProvider>
          </AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
