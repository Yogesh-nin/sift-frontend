import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// Turbopack infers the workspace root from the nearest lockfile, which finds an
// unrelated package-lock.json further up this machine's directory tree. Pin it
// to this repo — the frontend is a standalone project, not part of a workspace.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * Response headers, applied to every route.
 *
 * **These are defence in depth, not the defence.** The thing that actually stops
 * a document body from executing is `components/documents/markdown.tsx` never
 * turning it into HTML — see that file. These headers exist so that a mistake
 * *there* is contained rather than total, which is the right order to reason
 * about it in: a CSP that is load-bearing is a CSP one inline script away from
 * being decorative.
 *
 * What is deliberately **not** here: a `script-src` policy. Doing that properly
 * in the App Router means minting a per-request nonce in `proxy.ts` and threading
 * it through, which opts every route out of static rendering — a real cost, and a
 * change worth making on its own rather than folded into a feature. A
 * `script-src` with `'unsafe-inline'` (which Next needs without nonces) would be
 * the worst of both: the appearance of a policy and none of the protection.
 */
const securityHeaders = [
  {
    // Clickjacking. `frame-ancestors` is the modern form and covers what
    // X-Frame-Options did, including the case of multiple ancestors.
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      // Stops an injected <base> from re-pointing every relative URL on the page.
      "base-uri 'none'",
      // Plugins and <object>: no legitimate use here, and a bypass vector.
      "object-src 'none'",
      // A form injected into a document body can't post credentials off-origin.
      "form-action 'self'",
      // Documents can embed images from anywhere by design (markdown `![]()`),
      // so this stays open — but it is written out so that fact is a decision.
      "img-src 'self' data: https:",
      "upgrade-insecure-requests",
    ].join("; "),
  },
  {
    // Without this a response the browser can be talked into sniffing as HTML
    // becomes a script execution primitive.
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    // Document URLs contain org and document ids. Send the origin cross-site,
    // the full path only to ourselves.
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    // Nothing in this product uses these; denying them means an injected iframe
    // or script can't either.
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
