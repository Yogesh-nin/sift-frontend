"use client";

import { Check, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/app/app-shell";
import { useOrgSettingsForm } from "@/lib/hooks/use-org-settings-form";

/**
 * `/orgs/[orgId]/settings`.
 *
 * Only renaming, because renaming is all the backend offers. `DELETE /orgs/:orgId`
 * exists and is intentionally not wired up: it cascades to memberships,
 * invitations, documents, and chat sessions, and there is nothing yet for it to
 * take down — a destructive control with no undo shouldn't ship ahead of the
 * data it destroys.
 */
export function OrgSettingsScreen({ orgId }: { orgId: string }) {
  const model = useOrgSettingsForm(orgId);
  const { errors } = model.form.formState;

  if (model.loading) {
    return (
      <p
        className="flex items-center gap-2 py-10 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Loading settings…
      </p>
    );
  }

  return (
    <div className="max-w-lg">
      <PageHeading title="Settings">
        Changing the name doesn&rsquo;t affect anything inside the organization —
        members, roles, and content stay exactly as they are.
      </PageHeading>

      {!model.canRename ? (
        // Reachable by typing the URL: the tab is hidden for MEMBERs, and hiding
        // a tab is not a permission check. Say why rather than showing a form
        // that would 403 on submit.
        <Alert tone="info" title="Only owners and admins can rename an organization">
          You can see this organization&rsquo;s settings but not change them.
        </Alert>
      ) : (
        <form onSubmit={model.onSubmit} noValidate className="space-y-5">
          {model.error ? (
            <Alert title={model.error.title} icon={model.error.icon}>
              {model.error.detail}
            </Alert>
          ) : null}

          <Field
            label="Organization name"
            error={errors.name?.message}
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
              />
            )}
          </Field>

          <div className="flex items-center gap-3">
            <Button type="submit" loading={model.submitting}>
              Save changes
            </Button>

            {/* The form looks identical before and after a successful save, so
                without this nothing on screen would confirm it happened. */}
            {model.saved && !model.error ? (
              <p
                className="flex items-center gap-1.5 text-sm text-muted-foreground"
                role="status"
              >
                <Check className="size-4 text-primary" aria-hidden />
                Saved
              </p>
            ) : null}
          </div>
        </form>
      )}
    </div>
  );
}
