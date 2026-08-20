"use client";

import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordField } from "./password-field";
import { PASSWORD_MIN_LENGTH } from "@/lib/validation/auth";
import type { SignupFormModel } from "@/lib/hooks/use-signup-form";

/**
 * Tells an invited user what they're actually signing up to.
 *
 * Without this the two modes look identical apart from a missing field, and
 * someone following an invite link has no confirmation they're joining a team
 * rather than starting their own. The org's *name* can't be shown: there is no
 * endpoint to resolve an invitation token before it is redeemed.
 */
function InvitationNotice() {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border bg-primary-subtle px-3.5 py-3">
      <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <div className="text-sm">
        <p className="font-medium text-foreground">
          You&rsquo;re joining an existing organization
        </p>
        <p className="mt-0.5 text-muted-foreground">
          Sign up with the email address the invitation was sent to - it only
          works for that address.
        </p>
      </div>
    </div>
  );
}

/**
 * The signup form, as markup only. Mode selection, validation, and the
 * `orgName`/`invitationToken` mutual exclusion all live in `useSignupForm`; this
 * component reads `model.mode` and renders accordingly.
 */
export function SignupForm({ model }: { model: SignupFormModel }) {
  const { mode, form, onSubmit, submitting, error, errorRef } = model;
  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {mode === "join-org" ? <InvitationNotice /> : null}

      {error ? (
        <Alert ref={errorRef} icon={error.icon} title={error.title}>
          {error.detail}
        </Alert>
      ) : null}

      <Field label="Your name" error={errors.name?.message} required>
        {(control) => (
          <Input
            {...control}
            {...form.register("name")}
            autoComplete="name"
            placeholder="Alex Kim"
            invalid={Boolean(errors.name)}
            disabled={submitting}
          />
        )}
      </Field>

      <Field
        label="Work email"
        error={errors.email?.message}
        hint={
          mode === "join-org" ? "Must match the invited address" : undefined
        }
        required
      >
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
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        required
        autoComplete="new-password"
        disabled={submitting}
        {...form.register("password")}
      />

      {/* There is no organization-name field, and adding one would break signup:
          the backend runs ValidationPipe with `forbidNonWhitelisted`, so an extra
          property is a 400 rather than a silent ignore. Founders name their
          workspace on /welcome, immediately after this. */}

      <Button type="submit" size="lg" block loading={submitting} className="mt-2">
        {submitting
          ? "Creating your account…"
          : mode === "join-org"
            ? "Join the organization"
            : "Create account"}
      </Button>
    </form>
  );
}

export function SignupFooter() {
  return (
    <>
      Already have an account?{" "}
      <Link
        href="/login"
        className="font-medium text-primary underline underline-offset-4 hover:no-underline"
      >
        Sign in
      </Link>
    </>
  );
}
