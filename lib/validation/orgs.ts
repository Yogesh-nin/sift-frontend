import { z } from "zod";

/** backend: src/orgs/dto/update-org.dto.ts — UpdateOrgDto */
export const orgNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "Give your workspace a name" })
    .max(100, { message: "Keep the name under 100 characters" }),
});

export type OrgNameValues = z.infer<typeof orgNameSchema>;
