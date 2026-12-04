import type { Metadata } from "next";
import { Newsreader, Caveat } from "next/font/google";
import "./globals.css";
import { TabBar } from "@/components/TabBar";
import { getCurrentUser } from "@/lib/queries";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-handwritten",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Life Journal",
  description: "A quiet notebook for your days, people, books, and growth.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html lang="en" className={`${newsreader.variable} ${caveat.variable}`}>
      <body className="paper-grain min-h-screen antialiased">
        <TabBar isAuthenticated={Boolean(user)} />
        <main className="mx-auto max-w-[1100px] px-12 py-12">{children}</main>
      </body>
    </html>
  );
}
