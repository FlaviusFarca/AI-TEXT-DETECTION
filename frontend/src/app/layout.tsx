import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { ToastProvider } from "./components/Toast";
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
  title: "TextScan Studio — AI Text Detection & Forensic Telemetry",
  description: "Enterprise neural and stylometric text verification studio",
  manifest: "/manifest.json",
  icons: {
    icon: "/brand/icon.png",
    shortcut: "/brand/icon.png",
    apple: "/brand/icon.png",
  },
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
      <body className="min-h-screen bg-[#F9FAFB] text-[#0F172A] font-sans antialiased selection:bg-[#4F46E5] selection:text-white">
        <ToastProvider>
          <LanguageProvider>
            <QuotaProvider>
              <ServiceWorkerRegister />
              {children}
            </QuotaProvider>
          </LanguageProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
