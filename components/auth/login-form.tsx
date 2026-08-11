"use client";

import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordField } from "./password-field";
import type { LoginFormModel } from "@/lib/hooks/use-login-form";

/**
 * The login form, as markup only.
 *
 * Every decision this makes is a rendering decision. What happens on submit, what
 * an error means, and where the user goes next all live in `useLoginForm` — this
 * component only knows how to display the model it is handed, which is what makes
 * it renderable in a test or a gallery with a hand-built model and no network.
 */
export function LoginForm({ model }: { model: LoginFormModel }) {
  const { form, onSubmit, submitting, error, errorRef } = model;
  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {/* `noValidate` hands validation to the schema. The browser's own bubbles
          can't be styled, vanish on blur, and would contradict our messages. */}

      {error ? (
        <Alert ref={errorRef} icon={error.icon} title={error.title}>
          {error.detail}
        </Alert>
      ) : null}

      <Field label="Email" error={errors.email?.message} required>
        {(control) => (
          <Input
            {...control}
            {...form.register("email")}
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            invalid={Boolean(errors.email)}
            disabled={submitting}
          />
        )}
      </Field>

      <PasswordField
        label="Password"
        error={errors.password?.message}
        required
        autoComplete="current-password"
        disabled={submitting}
        {...form.register("password")}
      />

      <Button type="submit" size="lg" block loading={submitting} className="mt-2">
        {submitting ? "Signing in…" : "Sign in"}
      </Button>

      {/* No password reset endpoint exists (docs/auth.md, "Not built yet"), so
          there is no "Forgot password?" link to offer. Saying so is more honest
          than a link that goes nowhere. */}
      <p className="text-center text-xs text-muted-foreground">
        Password recovery isn&rsquo;t available yet — ask an organization owner if
        you&rsquo;re locked out.
      </p>
    </form>
  );
}

/** Kept next to the form so the two auth routes cross-link consistently. */
export function LoginFooter() {
  return (
    <>
      New here?{" "}
      <Link
        href="/signup"
        className="font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Create an account
      </Link>
    </>
  );
}
