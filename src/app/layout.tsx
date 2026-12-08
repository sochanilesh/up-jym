import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AmbientBackground } from "@/components/layout/ambient-background";

// Poppins is bundled in src/app/fonts (OFL-1.1) so the app never depends on
// Google Fonts being reachable at build or dev time.
const poppins = localFont({
  variable: "--font-body",
  display: "swap",
  src: [
    { path: "./fonts/poppins-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: {
    default: "BodyFitness Gym",
    template: "%s · BodyFitness Gym",
  },
  description: "Member, attendance and fee management for BodyFitness Gym.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#080a0f",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${poppins.variable} h-full`}>
      <body className="relative isolate min-h-full text-text">
        <AmbientBackground />
        {children}
      </body>
    </html>
  );
}
