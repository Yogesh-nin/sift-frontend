"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyField } from "@/components/ui/copy-field";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { inviteLink } from "@/lib/invite-link";
import { useInviteMemberForm } from "@/lib/hooks/use-invite-member-form";

/**
 * Invite by email — and then hand the link over, because nothing is emailed.
 *
 * The panel that appears after a successful invite is the point of this
 * component, not a flourish. `POST /orgs/:orgId/invitations` answers with the
 * token precisely because no mail provider is wired up yet; if the inviter
 * doesn't copy that link and send it themselves, the invitation exists in the
 * database and reaches nobody. The copy says so plainly rather than implying an
 * email is on its way.
 */
export function InviteMemberForm({ orgId }: { orgId: string }) {
  const model = useInviteMemberForm(orgId);
  const { errors } = model.form.formState;

  return (
    <section
      // No top rule: this sits directly under `PageHeading`, which already closes
      // itself with one. Adding another put two parallel hairlines a few pixels
      // apart with nothing between them.
      aria-labelledby="invite-heading"
    >
      <h2 id="invite-heading" className="text-display text-lg text-foreground">
        Invite someone
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Sift doesn&rsquo;t send email yet, so you&rsquo;ll get a link to pass on
        yourself. It works for seven days, once, and only for the address you
        enter.
      </p>

      <form onSubmit={model.onSubmit} noValidate className="mt-5 space-y-4">
        {model.error ? (
          <Alert title={model.error.title} icon={model.error.icon}>
            {model.error.detail}
          </Alert>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Field
            label="Email address"
            error={errors.email?.message}
            required
            className="flex-1"
          >
            {(control) => (
              <Input
                {...control}
                {...model.form.register("email")}
                type="email"
                autoComplete="off"
                placeholder="colleague@example.com"
                invalid={Boolean(errors.email)}
                disabled={model.submitting}
              />
            )}
          </Field>

          <Field label="Role" className="sm:w-44">
            {(control) => (
              <Select
                {...control}
                {...model.form.register("role")}
                disabled={model.submitting}
              >
                <option value="MEMBER">Member</option>
                <option value="ADMIN">Admin</option>
              </Select>
            )}
          </Field>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Admins can invite and remove people. Only an owner can change roles,
          and ownership can&rsquo;t be granted through an invitation.
        </p>

        <Button type="submit" loading={model.submitting}>
          Create invitation
        </Button>
      </form>

      {model.justInvited ? (
        <div className="mt-5 rounded-lg border border-primary/30 bg-primary-subtle p-4">
          <p className="text-sm font-medium text-foreground">
            Send this link to{" "}
            <span className="[overflow-wrap:anywhere]">
              {model.justInvited.email}
            </span>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Nothing was emailed. Anyone with this link who signs in with that
            address joins as {model.justInvited.role.toLowerCase()}.
          </p>

          <div className="mt-3">
            <CopyField
              value={inviteLink(model.justInvited.token)}
              label={`Copy invite link for ${model.justInvited.email}`}
            />
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={model.dismiss}
          >
            Done
          </Button>
        </div>
      ) : null}
    </section>
  );
}
