"use client";

import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { inviteMemberErrorMessage } from "@/lib/org-errors";
import {
  inviteMemberSchema,
  type InviteMemberValues,
} from "@/lib/validation/orgs";
import type { Invitation } from "@/lib/api-types";
import { useInviteMember } from "./use-org-members";

/**
 * The invite form on the members screen.
 *
 * Its unusual job: **surface the token it gets back.** No mail provider is wired
 * up, so `POST /orgs/:orgId/invitations` returning the token *is* the delivery
 * mechanism, and the inviter has to send the link by hand. `justInvited` holds
 * the last one so the screen can put it in front of them immediately - the
 * pending list below has it too, so a mis-click costs nothing.
 */
export interface InviteMemberFormModel {
  form: ReturnType<typeof useForm<InviteMemberValues>>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  error: AuthErrorMessage | null;
  /** The invitation created by the last successful submit. */
  justInvited: Invitation | null;
  dismiss: () => void;
}

export function useInviteMemberForm(orgId: string): InviteMemberFormModel {
  const mutation = useInviteMember(orgId);
  const [justInvited, setJustInvited] = useState<Invitation | null>(null);

  const form = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", role: "MEMBER" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const { reset } = form;

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      mutation.reset();
      return form.handleSubmit(async (values) => {
        try {
          const invitation = await mutation.mutateAsync(values);
          setJustInvited(invitation);
          // Clear the address but keep the role: inviting three people at once
          // usually means three people with the same role.
          reset({ email: "", role: values.role });
        } catch {
          // Rendered from `mutation.error`.
        }
      })(event);
    },
    [form, mutation, reset],
  );

  return {
    form,
    onSubmit,
    submitting: mutation.isPending,
    error: mutation.error ? inviteMemberErrorMessage(mutation.error) : null,
    justInvited,
    dismiss: () => setJustInvited(null),
  };
}
