import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored tooling, not our source: Impeccable's installed skill scripts.
    ".claude/**",
    // Playwright output.
    "test-results/**",
    "playwright-report/**",
  ]),

  /**
   * The two rules that keep document rendering safe, enforced rather than
   * remembered.
   *
   * Document content is unsanitized markdown written by one member of an
   * organization and rendered in another member's browser. `components/documents/
   * markdown.tsx` is safe *by construction* - react-markdown builds an element
   * tree and never an HTML string - and both of these would quietly undo that:
   *
   *   rehype-raw                exists to re-enable raw HTML in markdown. There
   *                             is no configuration of it that is safe here.
   *   dangerouslySetInnerHTML   the other way the same string becomes elements.
   *
   * The reason this is a lint rule and not a comment: the unsafe version of this
   * code looks almost identical to the safe version, so review is a poor guard.
   * Paired with `test/e2e/document-xss.spec.ts`, which proves the behaviour from
   * the outside.
   */
  {
    files: ["components/**/*.tsx", "app/**/*.tsx", "lib/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "rehype-raw",
              message:
                "rehype-raw re-enables raw HTML in markdown, which turns every document body into a stored XSS. See components/documents/markdown.tsx.",
            },
          ],
        },
      ],
      "react/no-danger": "error",
    },
  },
]);

export default eslintConfig;
