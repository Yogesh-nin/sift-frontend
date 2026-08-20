import { z } from "zod";

/**
 * Client-side mirrors of the backend's document DTOs.
 *
 * These exist to fail fast and say something useful - not to be the real check.
 * The backend re-validates everything, so a constraint here is a courtesy.
 *
 * backend: src/documents/documents.constants.ts, src/documents/dto/*.dto.ts
 */

/** backend: MAX_TITLE_LENGTH. */
export const TITLE_MAX_LENGTH = 200;

/** backend: MAX_CONTENT_LENGTH. */
export const CONTENT_MAX_LENGTH = 100_000;

/**
 * backend: MAX_SEARCH_LENGTH - matched to the title limit, because titles are the
 * only field `?q=` searches.
 *
 * Enforced as a `maxLength` on the search box rather than as a schema rule. Going
 * over is a 400 from the list endpoint, and that endpoint's 400 copy is about a
 * malformed link - which is not what happened if someone simply pasted a
 * paragraph into the filter. Capping the input is the honest fix.
 */
export const SEARCH_MAX_LENGTH = TITLE_MAX_LENGTH;

/**
 * Both limits are plain `.length` checks, and that is correct here - unlike the
 * password rule in `auth.ts`, which counts *bytes* because bcrypt does.
 * `class-validator`'s `@MaxLength` measures a JavaScript string the same way
 * `String.prototype.length` does, so these two numbers agree exactly.
 *
 * (The backend's JSON body limit *is* measured in bytes, but it sits deliberately
 * above the character limit so oversize content is a 400 naming the field rather
 * than a parser-level 413. Nothing here has to model that.)
 */
const title = z
  .string()
  .trim()
  .min(1, { message: "Give this document a title" })
  .max(TITLE_MAX_LENGTH, {
    message: `Titles are limited to ${TITLE_MAX_LENGTH} characters`,
  });

const content = z.string().max(CONTENT_MAX_LENGTH, {
  message: `Documents are limited to ${CONTENT_MAX_LENGTH.toLocaleString("en")} characters`,
});

/**
 * One schema for both creating and editing.
 *
 * Empty content is allowed on purpose, matching the backend: making a titled
 * placeholder and filling it in later is a normal way to use a knowledge base,
 * and a form that refuses to save one is a form people work around.
 */
export const documentFormSchema = z.object({ title, content });

export type DocumentFormValues = z.infer<typeof documentFormSchema>;
