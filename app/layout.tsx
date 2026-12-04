import type { Metadata } from "next";
import { Newsreader, Caveat } from "next/font/google";
import "./globals.css";
import { TabBar } from "@/components/TabBar";
import { PageTransition } from "@/components/PageTransition";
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

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var pref = localStorage.getItem("theme-preference");
    if (pref === "light" || pref === "dark") {
      document.documentElement.setAttribute("data-theme", pref);
    }
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${newsreader.variable} ${caveat.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="paper-grain min-h-screen overflow-x-hidden antialiased">
        <TabBar isAuthenticated={Boolean(user)} />
        <main className="mx-auto max-w-[1100px] px-12 py-12">
          <PageTransition>{children}</PageTransition>
        </main>
      </body>
    </html>
  );
}
