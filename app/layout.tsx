import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

/**
 * The only web font loaded.
 *
 * The UI face is deliberately the platform stack (see `--font-sans` in
 * `globals.css`) because Fluent specifies Segoe UI and Segoe is not licensable
 * for self-hosting off Microsoft's own properties. Code is different: a document
 * body's fenced blocks need a mono whose metrics don't shift between platforms,
 * so that one is shipped.
 */
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sift",
  description: "Multi-tenant AI knowledge base - search and chat over your team's documents.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/*
          THESIS: this is a Fluent 2 workspace in the Microsoft Teams register,
          executed as the convention rather than reinterpreted. It refuses the
          centred single-column document site: navigation is a persistent left
          rail, the document list is a standing pane beside the content, and
          nothing scrolls the whole window.
          OWN-WORLD: pure-gray Fluent neutrals (chroma 0), a gray canvas holding
          white surfaces, Fluent's paired elevation ramp, 4px corners, Segoe UI at
          a 14px base. Accent is teal in Fluent's brand role - the Teams structure
          without Microsoft's brand color.
          STORY: the visitor reads this as a work tool they already know how to
          operate, finds a document in the standing list, and reads it beside that
          list rather than after navigating away from it.
          FIRST VIEWPORT: brand top bar with a centred search pill; 68px icon rail
          left; 300px document list pane; white content surface filling the rest.
          Primary action sits at the top of the list pane.
          FORM: rail + list + content. User-pinned (Microsoft Teams); the concept
          roll does not apply to a named-convention brief, so there is no seed key.
          FINISH: unreviewed and undocumented is unfinished; this build ends with the
          finish review, the verdict, and DESIGN.md
        */}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
