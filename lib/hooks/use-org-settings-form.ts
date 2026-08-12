"use client";

import { useCallback, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { renameOrg } from "@/lib/api/orgs";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { orgWriteErrorMessage } from "@/lib/org-errors";
import { queryKeys } from "@/lib/query-keys";
import { orgNameSchema, type OrgNameValues } from "@/lib/validation/orgs";
import { useOrgMembership } from "./use-org-membership";

/**
 * Renaming an organization from its settings page — `PATCH /orgs/:orgId`, the
 * same call `/welcome` makes, in the place people look for it later.
 */
export interface OrgSettingsFormModel {
  form: ReturnType<typeof useForm<OrgNameValues>>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  loading: boolean;
  submitting: boolean;
  /** True just after a successful save, so the screen can confirm it. */
  saved: boolean;
  error: AuthErrorMessage | null;
  /** OWNER/ADMIN only, per the backend's `@Roles` on this route. */
  canRename: boolean;
}

export function useOrgSettingsForm(orgId: string): OrgSettingsFormModel {
  const queryClient = useQueryClient();
  const { membership, canManageMembers, isPending } = useOrgMembership(orgId);
  const currentName = membership?.org.name ?? null;

  const form = useForm<OrgNameValues>({
    resolver: zodResolver(orgNameSchema),
    defaultValues: { name: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill once the name arrives, and only once — a re-render must not
  // overwrite what someone has started typing.
  const prefilled = useRef(false);
  const { reset } = form;
  useEffect(() => {
    if (prefilled.current || currentName === null) return;
    prefilled.current = true;
    reset({ name: currentName });
  }, [currentName, reset]);

  const mutation = useMutation({
    mutationFn: (values: OrgNameValues) => renameOrg(orgId, values.name),
    onSuccess: (org) => {
      // The name is duplicated in three places the shell reads: `/auth/me`'s
      // memberships, the org list behind the switcher, and this form. Missing
      // one leaves the header showing the old name after a successful rename.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
      reset({ name: org.name });
    },
    meta: { skipAuthRedirect: true },
  });

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      mutation.reset();
      return form.handleSubmit((values) => {
        // Already the server's answer — skip the round trip.
        if (values.name === currentName) return Promise.resolve();
        return mutation.mutateAsync(values).catch(() => {});
      })(event);
    },
    [currentName, form, mutation],
  );

  return {
    form,
    onSubmit,
    loading: isPending,
    submitting: mutation.isPending,
    saved: mutation.isSuccess && !form.formState.isDirty,
    error: mutation.error ? orgWriteErrorMessage(mutation.error) : null,
    canRename: canManageMembers,
  };
}
