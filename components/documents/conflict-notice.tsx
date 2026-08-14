"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { absoluteTime, relativeTime } from "@/lib/format-time";
import type { ConflictInfo } from "@/lib/document-errors";

/**
 * What a lost-update conflict looks like to the person who lost the race.
 *
 * **Deliberately a banner above the editor, not a modal.** A modal would cover
 * the text this is about, and the first thing anyone does here is look at what
 * they wrote to decide whether it is worth keeping. The editor stays live and
 * editable underneath — they can copy paragraphs out, or merge by hand, before
 * choosing.
 *
 * **Both ways out are destructive, and both are labelled as such.** There is no
 * merge: the backend has no three-way diff and inventing one in the client would
 * be worse than an honest choice. What there *isn't* is a third option that
 * silently retries — re-sending with the server's fresh version is one line of
 * code and is exactly the lost update the compare-and-swap was built to stop, so
 * it is never something this component does on its own.
 */
export function ConflictNotice({
  conflict,
  onDiscardMine,
  onOverwrite,
  busy,
}: {
  conflict: ConflictInfo;
  onDiscardMine: () => void;
  onOverwrite: () => void;
  busy: boolean;
}) {
  return (
    <div
      // `alert`, not a plain region: this appears in response to a save the user
      // just triggered, and it changes what the Save button will do next.
      role="alert"
      className="rounded-md border border-destructive/40 bg-destructive-subtle p-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-destructive"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="font-medium text-foreground">
            Someone else saved this document while you were editing
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            It is now at version {conflict.currentVersion}
            {conflict.updatedAt ? (
              <>
                , saved{" "}
                <span title={absoluteTime(conflict.updatedAt)}>
                  {relativeTime(conflict.updatedAt)}
                </span>
              </>
            ) : null}
            . Your changes have not been saved and are still in the editor below —
            nothing has been lost yet.
          </p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button
              size="sm"
              variant="destructive"
              onClick={onOverwrite}
              loading={busy}
            >
              Save mine, replacing theirs
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={onDiscardMine}
              disabled={busy}
            >
              Discard mine and open theirs
            </Button>
          </div>

          <p className="mt-3 text-xs text-muted-foreground">
            Copy anything you want to keep before choosing — neither option merges
            the two versions.
          </p>
        </div>
      </div>
    </div>
  );
}
