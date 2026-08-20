"use client";

import Link from "next/link";
import { LogOut, MonitorSmartphone, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useSignOut } from "@/lib/hooks/use-sign-out";

/**
 * The account menu - everything that belongs to the *user* rather than to an
 * organization, which is why sessions live at `/settings/sessions` and not under
 * `/orgs/[orgId]/`. The token carries no org context; neither does a session.
 */
export function AccountMenu() {
  const { data: user } = useCurrentUser();
  const signOut = useSignOut();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        // Sits on the brand top bar, so it is tinted from the bar rather than
        // from the page: a card-coloured control up here reads as a hole punched
        // in the header.
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-rail-foreground/15 font-semibold text-rail-foreground transition-colors hover:bg-rail-foreground/25 focus-visible:outline-rail-foreground"
        aria-label="Account menu"
      >
        {/* An initial where we have a name, an icon where we don't - never a
            letter derived from the email, which for a shared or role address
            says nothing and looks like a mistake. */}
        {user?.name ? (
          user.name.trim().charAt(0).toUpperCase()
        ) : (
          <UserRound className="size-4" aria-hidden />
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <div className="px-2.5 py-2">
          {user?.name ? (
            <p className="truncate text-sm font-medium text-foreground">
              {user.name}
            </p>
          ) : null}
          <p className="truncate text-xs text-muted-foreground">
            {user?.email ?? "Signed in"}
          </p>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/settings/sessions">
            <MonitorSmartphone
              className="size-4 text-muted-foreground"
              aria-hidden
            />
            Where you&rsquo;re signed in
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={() => signOut.mutate()}
          disabled={signOut.isPending}
        >
          <LogOut className="size-4 text-muted-foreground" aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
