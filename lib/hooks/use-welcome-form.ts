"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { renameOrg } from "@/lib/api/orgs";
import { queryKeys } from "@/lib/query-keys";
import { orgNameSchema, type OrgNameValues } from "@/lib/validation/orgs";
import { POST_AUTH_DESTINATION } from "./use-establish-session";
import { useCurrentUser } from "./use-current-user";

/**
 * The "name your workspace" step, shown once, straight after founding an account.
 *
 * It exists because signup stopped collecting an organization name: the backend
 * derives "<name>'s Organization" so that the OAuth path (a redirect, which can
 * carry no body) and the form path provision organizations identically. That
 * placeholder is a reasonable default and a poor thing to show someone on their
 * first screen, so this asks — once, skippably.
 *
 * Which org: the founder has exactly one, and they OWN it. Reading it from
 * `GET /auth/me` rather than passing an id through the signup response keeps this
 * screen correct if someone simply navigates to it later.
 */
export interface WelcomeFormModel {
  form: ReturnType<typeof useForm<OrgNameValues>>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  /** Still working out which org to rename. */
  loading: boolean;
  submitting: boolean;
  /** The placeholder the server picked, shown so the user knows what they're replacing. */
  currentName: string | null;
  error: string | null;
  skip: () => void;
}

export function useWelcomeForm(): WelcomeFormModel {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: currentUser, isPending } = useCurrentUser();

  // The org this user founded. A brand-new account has exactly one membership;
  // `find` rather than `[0]` so an account that somehow has several doesn't get
  // an arbitrary one renamed.
  const ownedOrg =
    currentUser?.memberships.find((m) => m.role === "OWNER")?.org ?? null;

  const form = useForm<OrgNameValues>({
    resolver: zodResolver(orgNameSchema),
    defaultValues: { name: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill once `/auth/me` lands. Guarded so a re-render can't overwrite what
  // the user has started typing.
  const prefilled = useRef(false);
  const { reset } = form;
  useEffect(() => {
    if (prefilled.current || !ownedOrg) return;
    prefilled.current = true;
    reset({ name: ownedOrg.name });
  }, [ownedOrg, reset]);

  const goOn = useCallback(() => {
    router.replace(POST_AUTH_DESTINATION);
  }, [router]);

  const mutation = useMutation({
    mutationFn: (values: OrgNameValues) => {
      if (!ownedOrg) throw new Error("No organization to rename");
      return renameOrg(ownedOrg.id, values.name);
    },
    onSuccess: () => {
      // The org name is baked into /auth/me's membership list and the org list,
      // both of which the next screen reads.
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentUser });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myOrgs });
      goOn();
    },
  });

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      mutation.reset();
      return form.handleSubmit((values) => {
        // Unchanged from the placeholder — skip the round trip, the answer is
        // already what the server has.
        if (values.name === ownedOrg?.name) {
          goOn();
          return Promise.resolve();
        }
        return mutation.mutateAsync(values).catch(() => {});
      })(event);
    },
    [form, goOn, mutation, ownedOrg],
  );

  return {
    form,
    onSubmit,
    loading: isPending,
    submitting: mutation.isPending,
    currentName: ownedOrg?.name ?? null,
    error: mutation.error ? "Couldn't save that name. Try again." : null,
    skip: goOn,
  };
}
