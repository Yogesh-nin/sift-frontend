import { cva, type VariantProps } from "class-variance-authority";
import type { Role } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const roleBadge = cva(
  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      role: {
        // OWNER is the only one that gets colour. Three coloured badges in a
        // member list would read as three warnings; what actually matters at a
        // glance is who holds the role that can't be granted back.
        OWNER: "bg-primary-subtle text-primary",
        ADMIN: "bg-muted text-foreground",
        MEMBER: "bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { role: "MEMBER" },
  },
);

/**
 * A role, shown as what it is: a fact about a **(user, organization) pair**, not
 * about the user. The same person can be OWNER here and MEMBER next door, so this
 * never appears without an organization in view.
 *
 * Colour is never the only signal — the word is always there too.
 */
export function RoleBadge({
  role,
  className,
}: { role: Role; className?: string } & VariantProps<typeof roleBadge>) {
  return (
    <span className={cn(roleBadge({ role }), className)}>
      {role.charAt(0) + role.slice(1).toLowerCase()}
    </span>
  );
}
