import { z } from "zod";

/**
 * Client-side mirrors of the backend's auth DTOs.
 *
 * These exist to fail fast and say something useful - not to be the real check.
 * The backend re-validates everything (`ValidationPipe` with `whitelist` and
 * `forbidNonWhitelisted`), so a constraint here is a courtesy, never a guarantee.
 *
 * backend: src/auth/dto/signup.dto.ts, src/auth/dto/login.dto.ts
 */

/** bcrypt ignores bytes past 72, so the backend rejects rather than truncating. */
const PASSWORD_MAX_BYTES = 72;

export const PASSWORD_MIN_LENGTH = 8;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

// Trimmed *before* the format check, so a pasted address with a stray trailing
// space is accepted rather than rejected for a reason the user can't see.
const email = z
  .string()
  .trim()
  .min(1, { message: "Email is required" })
  .pipe(z.email({ message: "Enter a valid email address" }));

const personName = z
  .string()
  .trim()
  .min(1, { message: "Your name is required" })
  .max(100, { message: "Keep your name under 100 characters" });

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    message: `Use at least ${PASSWORD_MIN_LENGTH} characters`,
  })
  // Counted in bytes, not characters, to match bcrypt: an emoji is four of them,
  // so a 25-character password can still be over the limit.
  .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, {
    message: `Passwords are limited to ${PASSWORD_MAX_BYTES} bytes`,
  });

export const loginSchema = z.object({
  email,
  // Deliberately not the signup policy: an account created before a rule changed
  // must still be able to log in. Only presence is checked here.
  password: z.string().min(1, { message: "Enter your password" }),
});

export type LoginValues = z.infer<typeof loginSchema>;

/**
 * Which of the two signup paths the user is on (docs/auth.md, "The three ways a
 * membership gets created" - this covers the first two).
 *
 * The two differ only in what the *server* does with the account: found an
 * organization, or join the inviting one. The fields collected are identical.
 */
export type SignupMode = "create-org" | "join-org";

/**
 * Signup collects identity only - there is deliberately no organization name.
 *
 * The Google OAuth callback is a redirect with no request body, so it could never
 * carry one; accepting it here would mean two entry points that provision
 * organizations differently. Instead the backend derives a placeholder name and the
 * founder renames it right after (`PATCH /orgs/:orgId`, the `/welcome` step).
 *
 * Sending `orgName` anyway is a **400**, not a silent ignore: `ValidationPipe` runs
 * with `forbidNonWhitelisted`. So this schema is also what keeps the field gone.
 */
export const signupFormSchema = z.object({
  name: personName,
  email,
  password: newPassword,
});

export type SignupFormValues = z.infer<typeof signupFormSchema>;

/** The request body for signup. `invitationToken` is the only optional field. */
export type SignupPayload = SignupFormValues & {
  invitationToken?: string;
};

/**
 * Form values → request body.
 *
 * The token is omitted entirely rather than sent as `undefined`: `JSON.stringify`
 * drops undefined properties, but relying on that to satisfy a strict validator is
 * a coincidence, not a contract.
 */
export function toSignupPayload(
  values: SignupFormValues,
  invitationToken: string | null,
): SignupPayload {
  return invitationToken ? { ...values, invitationToken } : { ...values };
}
