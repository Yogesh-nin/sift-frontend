"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useSessionsScreen } from "@/lib/hooks/use-sessions-screen";
import { SessionRow } from "./session-row";

/**
 * "Where you're signed in" — the screen that makes the refresh-token model
 * visible to a person.
 *
 * All behaviour is in `useSessionsScreen`; the one non-markup line here is the
 * hook call.
 */
export function SessionsScreen() {
  const model = useSessionsScreen();

  return (
    <>
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Where you&rsquo;re signed in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Each device that has signed in to your account. If you don&rsquo;t
          recognise one, sign it out.
        </p>
      </header>

      {model.loadError ? (
        <Alert title="Couldn't load your sessions">{model.loadError}</Alert>
      ) : null}

      {model.revokeError ? (
        <Alert title="That didn't work" className="mb-4">
          {model.revokeError}
        </Alert>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {model.loading ? (
          <p
            className="flex items-center gap-2 px-5 py-8 text-sm text-muted-foreground"
            role="status"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Loading your sessions…
          </p>
        ) : model.sessions && model.sessions.length > 0 ? (
          <ul className="divide-y divide-border">
            {model.sessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                busy={model.revokingId === session.id}
                onRevoke={model.revoke}
              />
            ))}
          </ul>
        ) : (
          // Practically unreachable — the request that fetched this list came
          // from a session, so there is always at least one. Rendered anyway,
          // because "unreachable" and "never rendered" are different claims.
          <p className="px-5 py-8 text-sm text-muted-foreground">
            No active sessions.
          </p>
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Device and location are taken from each sign-in and can be inaccurate.
        &ldquo;Active&rdquo; updates roughly every 15 minutes, not on every action.
      </p>

      <section className="mt-10 rounded-xl border border-destructive/30 bg-destructive-subtle p-5">
        <h2 className="font-medium text-foreground">Sign out everywhere</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Ends every session, including this one, and takes effect immediately —
          use this if a device was lost or you think someone else has access.
        </p>

        {model.signOutEverywhereError ? (
          <Alert title="That didn't work" className="mt-4">
            {model.signOutEverywhereError}
          </Alert>
        ) : null}

        <Button
          variant="destructive"
          className="mt-4"
          onClick={() => model.setConfirmOpen(true)}
        >
          Sign out everywhere
        </Button>
      </section>

      <AlertDialog
        open={model.confirmOpen}
        onOpenChange={model.setConfirmOpen}
        title="Sign out of every device?"
        description="Every signed-in device, including this one, will be signed out immediately. You'll need to sign in again."
        confirmLabel="Sign out everywhere"
        confirmVariant="destructive"
        onConfirm={model.signOutEverywhere}
        loading={model.signingOutEverywhere}
      />
    </>
  );
}
