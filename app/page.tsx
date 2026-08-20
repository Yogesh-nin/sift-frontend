import type { Metadata } from "next";
import { EntryRedirect } from "@/components/auth/entry-redirect";

export const metadata: Metadata = {
  title: "Sift",
  description:
    "Multi-tenant AI knowledge base - search and chat over your team's documents.",
};

/**
 * The entry point: a fork, not a screen.
 *
 * Signed in, `/` means `/orgs`; signed out, it means `/login` - which is also
 * where the product is described and where signup is linked from, so there is no
 * third page for this route to be. The choice is made in the browser, because
 * that is the only place the session exists (see `use-entry-redirect.ts`).
 *
 * Nothing is drawn in the meantime *on purpose*. A spinner or a wordmark on a
 * route that exists for a few dozen milliseconds is a flash of content, and it
 * would be the first thing anyone sees of the app.
 *
 * The previous occupant of this file was the skeleton's backend health check.
 * That is what `npm run dev` plus the backend's own `/health` is for; it stopped
 * being a page the moment the app had real screens.
 */
export default function RootPage() {
  return (
    <>
      <EntryRedirect />

      {/*
        Every route in this app needs JavaScript, but this is the only one that
        renders literally nothing without it - the URL someone types, dead. Two
        real links cost nothing and keep the front door open.
      */}
      <noscript>
        <div className="mx-auto max-w-md px-6 py-16">
          <h1 className="text-title-2 text-foreground">Sift</h1>
          <p className="mt-2 text-muted-foreground">
            Sift needs JavaScript to run.{" "}
            <a href="/login" className="text-primary hover:underline">
              Sign in
            </a>{" "}
            or{" "}
            <a href="/signup" className="text-primary hover:underline">
              create an account
            </a>
            .
          </p>
        </div>
      </noscript>
    </>
  );
}
