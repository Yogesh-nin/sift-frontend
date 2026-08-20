/**
 * Turns a raw `User-Agent` into something a person can recognise.
 *
 * The backend records the header verbatim and lists "friendly device names" under
 * what it hasn't built - a real answer needs a maintained UA database. This is the
 * cheap 90% instead: enough to tell "the iPhone" from "the work laptop", which is
 * the only question this screen has to answer.
 *
 * Two rules it follows deliberately:
 *
 * - **Never invent.** An unrecognised agent falls back to the raw string rather
 *   than to "Unknown device", because the raw string is at least evidence.
 * - **Never decide anything.** The User-Agent is client-controlled and trivially
 *   forged. Nothing may branch on this beyond what it prints.
 */

const BROWSERS: ReadonlyArray<[RegExp, string]> = [
  // Order matters: Edge and Opera both claim Chrome, Chrome claims Safari.
  [/\bEdgA?\/[\d.]+/, "Edge"],
  [/\bOPR\/[\d.]+/, "Opera"],
  [/\bSamsungBrowser\/[\d.]+/, "Samsung Internet"],
  [/\bFirefox\/[\d.]+/, "Firefox"],
  [/\bChrome\/[\d.]+/, "Chrome"],
  [/\bSafari\/[\d.]+/, "Safari"],
];

const PLATFORMS: ReadonlyArray<[RegExp, string]> = [
  [/\biPhone\b/, "iPhone"],
  [/\biPad\b/, "iPad"],
  [/\bAndroid\b/, "Android"],
  [/\bWindows NT\b/, "Windows"],
  [/\bMac OS X\b/, "macOS"],
  [/\bCrOS\b/, "ChromeOS"],
  [/\bLinux\b/, "Linux"],
];

function firstMatch(
  value: string,
  table: ReadonlyArray<[RegExp, string]>,
): string | null {
  for (const [pattern, label] of table) {
    if (pattern.test(value)) return label;
  }
  return null;
}

export function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Unrecognised device";

  const browser = firstMatch(userAgent, BROWSERS);
  const platform = firstMatch(userAgent, PLATFORMS);

  if (browser && platform) return `${browser} on ${platform}`;
  if (browser) return browser;
  if (platform) return platform;

  // Unparsed. Truncated because a full UA string is long enough to wreck the
  // layout, and the tail is the least informative part.
  return userAgent.length > 60 ? `${userAgent.slice(0, 60)}…` : userAgent;
}
