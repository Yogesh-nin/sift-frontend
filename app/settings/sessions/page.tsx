import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SessionsScreen } from "@/components/settings/sessions-screen";
import { Wordmark } from "@/components/brand/wordmark";

export const metadata: Metadata = {
  title: "Sessions · Sift",
  robots: { index: false, follow: false },
};

/**
 * Account-level, not org-level — sessions belong to the *user*, and the token
 * carries no org context. Hence `/settings/...` rather than `/orgs/[orgId]/...`.
 */
export default function SessionsPage() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-10 px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <Wordmark />
        <Link
          href="/orgs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Link>
      </div>

      <main>
        <SessionsScreen />
      </main>
    </div>
  );
}
