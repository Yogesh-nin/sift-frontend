"use client";

import { Laptop, Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deviceLabel } from "@/lib/device-label";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import type { Session } from "@/lib/api-types";

/** Mobile vs. desktop glyph. Cosmetic — the label carries the real information. */
function DeviceIcon({ userAgent }: { userAgent: string | null }) {
  const isMobile = userAgent
    ? /\b(iPhone|iPad|Android|Mobile)\b/.test(userAgent)
    : false;
  const Icon = isMobile ? Smartphone : Laptop;

  return (
    <span
      className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
}

export interface SessionRowProps {
  session: Session;
  busy: boolean;
  onRevoke: (sessionId: string) => void;
}

export function SessionRow({ session, busy, onRevoke }: SessionRowProps) {
  const label = deviceLabel(session.userAgent);

  return (
    <li className="flex items-start gap-3.5 px-4 py-4 sm:px-5">
      <DeviceIcon userAgent={session.userAgent} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-medium text-foreground">{label}</p>
          {session.current ? (
            // Text, not a colour. "This device" has to survive being read aloud
            // and being seen by someone who can't distinguish the accent.
            <span className="rounded-full bg-primary-subtle px-2 py-0.5 text-xs font-medium text-primary">
              This device
            </span>
          ) : null}
        </div>

        <p className="mt-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {session.ipAddress ?? "IP unknown"}
          {" · "}
          {/* `title` carries the exact timestamp behind the fuzzy one. */}
          <span title={absoluteTime(session.lastActiveAt)}>
            active {relativeTime(session.lastActiveAt)}
          </span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          <span title={absoluteTime(session.startedAt)}>
            Signed in {relativeTime(session.startedAt)}
          </span>
        </p>
      </div>

      {session.current ? null : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onRevoke(session.id)}
          disabled={busy}
          // The visible label is just "Sign out"; the accessible name says which
          // device, so a screen-reader user isn't picking between identical buttons.
          aria-label={`Sign out ${label}`}
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Sign out
        </Button>
      )}
    </li>
  );
}
