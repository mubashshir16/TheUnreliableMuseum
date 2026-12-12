import type { Metadata } from "next";
import { Suspense } from "react";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import "./globals.css";
import { SmoothScrollProvider } from "@/components/SmoothScrollProvider";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const instrumentSans = localFont({
  variable: "--font-instrument-sans",
  src: [
    {
      path: "../../node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
});

const ibmPlexMono = localFont({
  variable: "--font-ibm-plex-mono",
  src: [
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
  ],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://the-unreliable-museum.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "The Unreliable Museum — AI Event Reconstruction & Investigation Platform",
    template: "%s — The Unreliable Museum",
  },
  description:
    "Upload testimonies, photographs, and recordings. Let AI uncover conflicting accounts, reconstruct timelines, and transform your evidence into an interactive digital museum.",
  openGraph: {
    type: "website",
    siteName: "The Unreliable Museum",
    title: "The Unreliable Museum — One Event. Multiple Memories. Discover the Contradictions.",
    description:
      "AI-powered memory investigation and event reconstruction platform with source-grounded contradiction analysis and interactive 3D museum galleries.",
  },
  twitter: {
    card: "summary_large_image",
    title: "The Unreliable Museum",
    description:
      "Upload testimonies, photographs and recordings. Uncover conflicting accounts, reconstruct timelines, and explore evidence in 3D.",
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
      className={`${GeistSans.variable} ${instrumentSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#070B14] text-[#F1F5F9] selection:bg-[#22D3EE]/25 selection:text-[#F1F5F9]">
        <AuthProvider>
          <SmoothScrollProvider>
            <Suspense fallback={<div className="h-16 bg-[#070B14]" />}>
              <Navbar />
            </Suspense>
            <main className="flex-1">{children}</main>
            <Suspense fallback={null}>
              <Footer />
            </Suspense>
          </SmoothScrollProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
