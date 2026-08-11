"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/brand/wordmark";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useSignOut } from "@/lib/hooks/use-sign-out";

/**
 * PLACEHOLDER — not the org switcher.
 *
 * It exists so the auth flow terminates somewhere real instead of a 404, and so a
 * successful sign-in is observable end to end. It shows what `GET /auth/me`
 * actually returned and nothing more; the real `/orgs` screen (create an org,
 * switch between them, see roles properly) is its own tracked item in CLAUDE.md.
 *
 * Replace this file wholesale — don't grow it.
 */
export function OrgLandingStub() {
  const { data, isPending, error } = useCurrentUser();
  const signOut = useSignOut();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-8 px-6 py-16">
      <Wordmark />

      <div className="rounded-xl border border-border bg-card p-6">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Placeholder screen
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          You&rsquo;re signed in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The organization switcher hasn&rsquo;t been built yet. This page shows
          what <code className="font-mono text-xs">GET /auth/me</code> returned,
          so the sign-in flow can be verified end to end.
        </p>

        <div className="mt-6 border-t border-border pt-6">
          {isPending ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Loading your account…
            </p>
          ) : error ? (
            <Alert title="Couldn't load your account">{error.message}</Alert>
          ) : (
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Signed in as</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {data?.name ?? "—"}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({data?.email})
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  Organizations ({data?.memberships.length ?? 0})
                </dt>
                <dd className="mt-1.5">
                  <ul className="space-y-1.5">
                    {data?.memberships.map(({ org, role }) => (
                      <li
                        key={org.id}
                        className="flex items-center justify-between gap-4 rounded-md bg-muted px-3 py-2"
                      >
                        <span className="truncate font-medium text-foreground">
                          {org.name}
                        </span>
                        <span className="shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {role}
                        </span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          onClick={() => signOut.mutate()}
          loading={signOut.isPending}
        >
          Sign out
        </Button>
        <Button asChild variant="ghost">
          <Link href="/settings/sessions">Where you&rsquo;re signed in</Link>
        </Button>
      </div>
    </main>
  );
}
