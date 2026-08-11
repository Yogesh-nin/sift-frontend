import * as React from "react";
import { Wordmark } from "@/components/brand/wordmark";
import { BrandPanel } from "./brand-panel";

/**
 * Two-column frame shared by every auth screen: positioning on the left, the form
 * on the right. Below `lg` the left column is dropped entirely and the wordmark
 * moves inline above the form, so a phone shows the form and nothing else.
 *
 * Pure layout — it takes children and renders them. No screen-specific knowledge
 * lives here, which is why login, signup, and the OAuth callback can all use it.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh w-full lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] xl:grid-cols-2">
      <BrandPanel />

      <main className="flex flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Wordmark />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/**
 * The title and supporting line above a form.
 *
 * `<h1>` because each auth route is its own page and needs exactly one — the
 * brand panel's heading is an `<h2>`, so the document outline stays in order.
 */
export function AuthHeading({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      {children ? (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {children}
        </p>
      ) : null}
    </div>
  );
}

/** Bottom-of-form link to the other auth route. */
export function AuthFooterLink({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-8 text-center text-sm text-muted-foreground">{children}</p>
  );
}
