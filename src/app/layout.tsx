import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ghviz.vercel.app"),
  title: "GH Visualiser — Grasshopper (.gh / .ghx) Viewer Without Rhino",
  description:
    "A browser-native viewer for Grasshopper (.gh/.ghx) definitions. Inspect, wire, annotate, analyse topology, export AI JSON, and share visual programming canvases without Rhino.",
  keywords: [
    "Grasshopper viewer",
    "Grasshopper .gh online viewer",
    "Rhino Grasshopper visualiser",
    "parametric design inspector",
    "GHX XML parser",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "https://ghviz.vercel.app",
    siteName: "GH Visualiser",
    title: "GH Visualiser — View Grasshopper Definitions Without Rhino",
    description:
      "Inspect Grasshopper (.gh/.ghx) graphs, nested Clusters, topology bottlenecks, and AI JSON directly in your browser.",
    images: [
      {
        url: "/gh-logo.png",
        width: 1024,
        height: 1024,
        alt: "GH Visualiser Logo",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
