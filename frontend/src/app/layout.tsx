import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "CoachConnect - Find Your Perfect Coach",
  description:
    "Private sports lessons from verified coaches near you. Any sport. Any level. Book in seconds.",
  keywords: [
    "sports coaching",
    "private lessons",
    "baseball coaching",
    "youth sports",
    "find a coach",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
