import { z } from "zod";

/** backend: src/orgs/dto/update-org.dto.ts - UpdateOrgDto */
export const orgNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "Give your workspace a name" })
    .max(100, { message: "Keep the name under 100 characters" }),
});

export type OrgNameValues = z.infer<typeof orgNameSchema>;

/**
 * backend: src/orgs/dto/invite-member.dto.ts - InviteMemberDto
 *
 * `role` excludes OWNER, matching the backend's `INVITABLE_ROLES`. That isn't a
 * simplification: inviting is an ADMIN capability, so an invitation that could
 * grant ownership would be privilege escalation. Enforcing it here as well keeps
 * the impossible option from ever reaching a `<select>`.
 */
export const inviteMemberSchema = z.object({
  // Trimmed before the format check, matching `lib/validation/auth.ts` - a
  // pasted address with a trailing space shouldn't fail for an invisible reason.
  email: z
    .string()
    .trim()
    .min(1, { message: "Enter an email address" })
    .pipe(z.email({ message: "Enter a valid email address" })),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export type InviteMemberValues = z.infer<typeof inviteMemberSchema>;
