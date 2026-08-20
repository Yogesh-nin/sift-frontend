"use client";

import ReactMarkdown, {
  defaultUrlTransform,
  type UrlTransform,
} from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * The **only** place a document's body becomes DOM.
 *
 * ---
 * ## Why this file is the security boundary of the whole feature
 *
 * The backend stores document content verbatim and does not sanitize it - that
 * is deliberate and documented on its side ("escaping is the renderer's job;
 * stripping tags on write would corrupt documents that legitimately discuss
 * HTML"). So the text arriving here is **unsanitized markdown typed by another
 * member of the organization**.
 *
 * What that is worth to an attacker is set by this app's storage decision: the
 * refresh token lives in `localStorage`, is valid for 30 days, and is readable by
 * any script running on this origin. A stored XSS in a document body is therefore
 * not a defacement - it is *every colleague who opens that document handing over
 * their account*, including colleagues who belong to other organizations. This
 * milestone is the first time one user's input renders in another user's browser,
 * and it is the moment that trade-off starts costing something.
 *
 * ## How it is prevented, and why it is prevention by construction
 *
 * `react-markdown` builds a **React element tree**. It never produces an HTML
 * string and nothing here calls `dangerouslySetInnerHTML`, so raw HTML in the
 * source has no path to becoming an element - it is emitted as text. That is the
 * reason this approach was chosen over `marked`/`markdown-it` + DOMPurify: the
 * sanitizer approach is one forgotten call away from a hole, and the hole is
 * invisible in review because the dangerous line looks like the safe one.
 *
 * ### The rules that keep it that way
 *
 * 1. **Never add `rehype-raw`.** It exists precisely to re-enable raw HTML, and
 *    adding it silently converts every document in the product into an XSS
 *    vector. There is no configuration of it that is safe here.
 * 2. **Never render document content through `dangerouslySetInnerHTML`**, in this
 *    file or any other.
 * 3. **Never widen `urlTransform`** without deciding what a `javascript:` URL in a
 *    link should do.
 *
 * Rules 1 and 2 are enforced by an ESLint rule (see `eslint.config.mjs`) rather
 * than by memory, and by `test/e2e/document-xss.spec.ts`, which stores a payload
 * set as a real document and asserts nothing executes.
 *
 * ## What is deliberately *not* claimed
 *
 * This is not a sanitizer and does not pretend to be one. It is safe because of
 * what it never does, not because of what it strips.
 */

/**
 * URL policy for links and images.
 *
 * `defaultUrlTransform` returns `''` for any URL whose protocol is outside
 * `/^(https?|ircs?|mailto|xmpp)$/i`, and leaves relative URLs alone - so
 * `javascript:` and `data:` are both dropped. Verified against the installed
 * source (react-markdown 10.1.0), not assumed. This delegates to it rather than
 * reimplementing a URL parser badly.
 *
 * It is passed **explicitly** even though it is the default, and that is the
 * whole point of the line: an upgrade that loosened the default would otherwise
 * widen this app's attack surface with no diff to review. Written out, the policy
 * is a thing someone has to change on purpose.
 */
const urlTransform: UrlTransform = (url) => defaultUrlTransform(url);

export interface MarkdownProps {
  /** Raw, unsanitized markdown. See the file comment before touching this. */
  children: string;
}

/**
 * Renders a document body.
 *
 * The element overrides below are styling and link-safety only - they never
 * introduce a component that takes HTML. `target="_blank"` gets
 * `rel="noopener noreferrer"`: without `noopener` the opened page can reach back
 * through `window.opener` and navigate this tab somewhere that looks like Sift
 * and asks for a password.
 */
export function Markdown({ children }: MarkdownProps) {
  return (
    <div
      // A stable hook for `test/e2e/document-xss.spec.ts`, which has to assert
      // that *this subtree* contains no script/iframe/event-handler element. A
      // page-wide selector would count Next.js's own bundle scripts and prove
      // nothing about the document body.
      data-markdown-body
      // No font-size of its own: a document body is body text, so it takes the
      // ramp's base. Only the leading is loosened, because prose read in long
      // runs wants more air than the 14px UI line-height Fluent sets for rows
      // and controls.
      className="wrap-anywhere leading-relaxed text-foreground"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // No rehype plugins. In particular, no `rehype-raw` - see above.
        urlTransform={urlTransform}
        components={{
          // Headings take the display voice, which is what keeps a document body
          // reading as the same publication as the page around it. The spacing is
          // asymmetric on purpose - more air above a heading than below it, so it
          // binds to the text it introduces instead of floating between two.
          h1: ({ children: c }) => (
            <h2 className="text-display mt-10 mb-3 text-xl first:mt-0">{c}</h2>
          ),
          // The document's own title is the page's h1, so a markdown `#` starts at
          // h2 - otherwise every document ships two h1s and the outline is wrong
          // for anyone navigating by headings.
          h2: ({ children: c }) => (
            <h3 className="text-display mt-9 mb-2.5 text-lg first:mt-0">{c}</h3>
          ),
          h3: ({ children: c }) => (
            <h4 className="text-display mt-8 mb-2 text-base first:mt-0">{c}</h4>
          ),
          h4: ({ children: c }) => (
            <h5 className="mt-7 mb-2 font-semibold first:mt-0">{c}</h5>
          ),
          p: ({ children: c }) => <p className="my-3 first:mt-0">{c}</p>,
          a: ({ children: c, href }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:no-underline"
            >
              {c}
            </a>
          ),
          ul: ({ children: c }) => (
            <ul className="my-3 list-disc space-y-1 pl-6">{c}</ul>
          ),
          ol: ({ children: c }) => (
            <ol className="my-3 list-decimal space-y-1 pl-6">{c}</ol>
          ),
          blockquote: ({ children: c }) => (
            // A hairline, like every other rule in the product - not a thick
            // accent bar. The indent does the work; the line just marks it.
            <blockquote className="my-5 border-l border-control pl-5 text-muted-foreground">
              {c}
            </blockquote>
          ),
          code: ({ children: c, className }) => {
            // react-markdown marks fenced blocks with a `language-*` class; inline
            // code has none. Distinguishing them here avoids wrapping inline code
            // in block styling.
            const fenced = /language-/.test(className ?? "");
            if (fenced) {
              return (
                <code className="block font-mono text-[0.8125rem]">{c}</code>
              );
            }
            return (
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
                {c}
              </code>
            );
          },
          pre: ({ children: c }) => (
            // Its own scroll container: a long line of code must never make the
            // page itself scroll sideways.
            <pre className="my-4 overflow-x-auto rounded-md border border-border bg-muted p-4">
              {c}
            </pre>
          ),
          table: ({ children: c }) => (
            <div className="my-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{c}</table>
            </div>
          ),
          th: ({ children: c }) => (
            <th className="border border-border bg-muted px-3 py-2 text-left font-medium">
              {c}
            </th>
          ),
          td: ({ children: c }) => (
            <td className="border border-border px-3 py-2 align-top">{c}</td>
          ),
          hr: () => <hr className="my-6 border-border" />,
          img: ({ src, alt }) => (
            /* eslint-disable-next-line @next/next/no-img-element --
               `src` is arbitrary text from a document body, so next/image's
               remote-pattern allowlist cannot cover it and would render a broken
               image for every legitimate external URL. `referrerPolicy` stops the
               request from telling a third-party host which document embedded it. */
            <img
              src={typeof src === "string" ? src : undefined}
              alt={alt ?? ""}
              className="my-4 max-w-full rounded-md border border-border"
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
