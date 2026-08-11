import { AuthShell } from "@/components/auth/auth-shell";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";

/**
 * Frame shared by every unauthenticated screen: the two-column shell, plus the
 * "you're already signed in" bounce so no route has to remember it.
 *
 * Stays a Server Component — only the redirect is client-side, and it's isolated
 * in its own module for exactly that reason.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthShell>
      <RedirectIfAuthenticated />
      {children}
    </AuthShell>
  );
}
