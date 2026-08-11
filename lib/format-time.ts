/**
 * Pinned to the document's language rather than left as `undefined`.
 *
 * `undefined` means "the user's OS locale", which produced German timestamps
 * ("vor 2 Minuten") inside an English page declared `lang="en"` — visually
 * jarring, and a real accessibility fault: a screen reader pronounces the run
 * with the wrong voice because the markup claims it is English.
 *
 * When the app gains real i18n this becomes the active locale, and it is the only
 * line that has to know. Until then, matching `<html lang>` is the correct answer.
 */
const LOCALE = "en";

const RELATIVE = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

const DIVISIONS: ReadonlyArray<[seconds: number, unit: Intl.RelativeTimeFormatUnit]> = [
  [60, "second"],
  [3600, "minute"],
  [86_400, "hour"],
  [604_800, "day"],
  [2_629_800, "week"],
  [31_557_600, "month"],
  [Infinity, "year"],
];

/**
 * "3 minutes ago", "yesterday".
 *
 * `Intl` rather than a date library: it localises for free and this is the only
 * formatting the auth screens need. Call it from an effect or a client-only
 * render — a relative time computed on the server and again on the client is a
 * hydration mismatch waiting to happen.
 */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const elapsedSeconds = (new Date(iso).getTime() - now) / 1000;
  const magnitude = Math.abs(elapsedSeconds);

  let previousBound = 1;
  for (const [bound, unit] of DIVISIONS) {
    if (magnitude < bound) {
      return RELATIVE.format(Math.round(elapsedSeconds / previousBound), unit);
    }
    previousBound = bound;
  }

  return RELATIVE.format(Math.round(elapsedSeconds / 31_557_600), "year");
}

/** Absolute timestamp for a `title` attribute — the precise answer behind the fuzzy one. */
export function absoluteTime(iso: string): string {
  return new Date(iso).toLocaleString(LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
