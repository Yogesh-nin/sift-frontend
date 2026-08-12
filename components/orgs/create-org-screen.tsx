"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/app/app-shell";
import { useCreateOrgForm } from "@/lib/hooks/use-create-org-form";

/**
 * `/orgs/new`. All behaviour is in `useCreateOrgForm`; the only non-markup line
 * here is the hook call.
 */
export function CreateOrgScreen() {
  const model = useCreateOrgForm();
  const { errors } = model.form.formState;

  return (
    <div className="max-w-lg">
      <PageHeading title="New organization">
        You&rsquo;ll be its owner. Members, documents, and chats all live inside a
        single organization and are never shared between them.
      </PageHeading>

      <form onSubmit={model.onSubmit} noValidate className="space-y-5">
        {model.error ? (
          <Alert title={model.error.title} icon={model.error.icon}>
            {model.error.detail}
          </Alert>
        ) : null}

        <Field
          label="Organization name"
          error={errors.name?.message}
          hint="Usually your company or team name. You can change it later."
          required
        >
          {(control) => (
            <Input
              {...control}
              {...model.form.register("name")}
              autoComplete="organization"
              placeholder="Acme"
              invalid={Boolean(errors.name)}
              disabled={model.submitting}
              autoFocus
            />
          )}
        </Field>

        <div className="flex flex-col gap-3 pt-1 sm:flex-row-reverse sm:justify-start">
          <Button type="submit" loading={model.submitting}>
            Create organization
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={model.cancel}
            disabled={model.submitting}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
