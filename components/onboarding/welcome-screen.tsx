"use client";

import { AuthHeading } from "@/components/auth/auth-shell";
import { useWelcomeForm } from "@/lib/hooks/use-welcome-form";
import { WelcomeForm } from "./welcome-form";

/** Composition root for /welcome. The one non-markup line is the hook call. */
export function WelcomeScreen() {
  const model = useWelcomeForm();

  return (
    <>
      <AuthHeading title="Name your workspace">
        We&rsquo;ve created one for you. Give it a name your team will recognise.
      </AuthHeading>

      <WelcomeForm model={model} />
    </>
  );
}
