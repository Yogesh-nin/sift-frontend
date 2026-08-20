"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createOrg } from "@/lib/api/orgs";
import type { AuthErrorMessage } from "@/lib/auth-errors";
import { orgWriteErrorMessage } from "@/lib/org-errors";
import { queryKeys } from "@/lib/query-keys";
import { orgNameSchema, type OrgNameValues } from "@/lib/validation/orgs";

/**
 * `/orgs/new` - an additional organization for someone who already has an account.
 *
 * Distinct from `/welcome`, which *renames* the one the backend created at signup.
 * This one calls `POST /orgs` and makes the caller its OWNER. Worth keeping
 * separate rather than parameterising a single "org name form": the two differ in
 * verb, in what happens if you skip them, and in what a failure means.
 */
export interface CreateOrgFormModel {
  form: ReturnType<typeof useForm<OrgNameValues>>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  error: AuthErrorMessage | null;
  cancel: () => void;
}

export function useCreateOrgForm(): CreateOrgFormModel {
  const router = useRouter();
  const queryClient = useQueryClient();

  const form = useForm<OrgNameValues>({
    resolver: zodResolver(orgNameSchema),
    defaultValues: { name: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const mutation = useMutation({
    mutationFn: (values: OrgNameValues) => createOrg(values.name),
    onSuccess: (org) => {
      // The new membership is inside `/auth/me` as well as the org list, and the
      // switcher in the shell of the very next screen reads both.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
      // `replace`, not `push`: the form has been submitted and going back to it
      // would invite creating a second organization by accident.
      router.replace(`/orgs/${org.id}`);
    },
    meta: { skipAuthRedirect: true },
  });

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      mutation.reset();
      return form.handleSubmit((values) =>
        // Swallowed because the error is rendered from `mutation.error`; an
        // unhandled rejection here would only be noise in the console.
        mutation.mutateAsync(values).catch(() => {}),
      )(event);
    },
    [form, mutation],
  );

  return {
    form,
    onSubmit,
    submitting: mutation.isPending,
    error: mutation.error ? orgWriteErrorMessage(mutation.error) : null,
    cancel: () => router.back(),
  };
}
