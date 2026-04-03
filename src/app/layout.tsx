import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { QueryProvider } from "@/providers/QueryProvider";
import { ThemeApplicator } from "@/components/ThemeApplicator";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Altura — Fund Portfolio Management",
    template: "%s | Altura",
  },
  description:
    "Professional investment fund portfolio management platform for institutional investors.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} font-sans antialiased`}>
        <QueryProvider>
          <ThemeApplicator />
          {children}
        </QueryProvider>
      </body>
    </html>
  );
}
