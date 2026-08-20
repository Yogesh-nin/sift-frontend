"use client";

import { useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { signup } from "@/lib/api/auth";
import { signupErrorMessage, type AuthErrorMessage } from "@/lib/auth-errors";
import {
  signupFormSchema,
  toSignupPayload,
  type SignupFormValues,
  type SignupMode,
} from "@/lib/validation/auth";
import {
  POST_AUTH_DESTINATION,
  POST_SIGNUP_DESTINATION,
  useEstablishSession,
} from "./use-establish-session";

/**
 * Everything the signup screen does, for both of its modes.
 *
 * The mode is derived from the presence of an invitation token rather than from a
 * user-facing choice - someone arriving on an invite link is joining a team, not
 * founding one. It changes no fields (signup collects identity only); it changes
 * the copy, and where the user lands afterwards.
 */
export interface SignupFormModel {
  mode: SignupMode;
  form: ReturnType<typeof useForm<SignupFormValues>>;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  error: AuthErrorMessage | null;
  errorRef: React.RefObject<HTMLDivElement | null>;
}

export function useSignupForm(
  invitationToken: string | null,
): SignupFormModel {
  const establishSession = useEstablishSession();
  const errorRef = useRef<HTMLDivElement>(null);

  const mode: SignupMode = invitationToken ? "join-org" : "create-org";

  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: { name: "", email: "", password: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const mutation = useMutation({
    mutationFn: signup,
    // 403 here means "that invitation was issued to another address" - a message
    // to render, not a reason to redirect. See providers.tsx.
    meta: { skipAuthRedirect: true },
    onSuccess: (response) =>
      // A founder goes to /welcome to name the organization the server just made
      // for them. Someone who joined via invitation is landing in a team that
      // already has a name, and renaming it isn't theirs to do.
      establishSession(
        response,
        mode === "create-org" ? POST_SIGNUP_DESTINATION : POST_AUTH_DESTINATION,
      ),
    onError: () => {
      requestAnimationFrame(() => errorRef.current?.focus());
    },
  });

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      mutation.reset();
      return form.handleSubmit((values) =>
        mutation.mutateAsync(toSignupPayload(values, invitationToken)).catch(() => {}),
      )(event);
    },
    [form, invitationToken, mutation],
  );

  return {
    mode,
    form,
    onSubmit,
    submitting: mutation.isPending,
    error: mutation.error ? signupErrorMessage(mutation.error) : null,
    errorRef,
  };
}
