"use client";

import { useCallback, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { login } from "@/lib/api/auth";
import { loginErrorMessage, type AuthErrorMessage } from "@/lib/auth-errors";
import { loginSchema, type LoginValues } from "@/lib/validation/auth";
import { useEstablishSession } from "./use-establish-session";

/**
 * Everything the login screen *does*, with none of what it looks like.
 *
 * `LoginForm` renders this and holds no logic of its own. Keeping the split at
 * this seam means the submit path, the error mapping, and the focus behaviour are
 * all testable without mounting a tree - and the component stays readable as
 * markup rather than as a program with markup in it.
 */
export interface LoginFormModel {
  form: ReturnType<typeof useForm<LoginValues>>;
  /** Pass straight to `<form onSubmit>`. */
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  submitting: boolean;
  /** Form-level failure - the ones no single field owns. Null when there is none. */
  error: AuthErrorMessage | null;
  /** Attach to the error alert so it can be focused when it appears. */
  errorRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * `nextPath` is where to land after signing in, when something sent the user
 * here from a specific page - currently only an invitation link opened while
 * signed out. It has already been through `safeInternalPath`; passing an
 * unchecked query-string value here would be an open redirect.
 */
export function useLoginForm(nextPath?: string | null): LoginFormModel {
  const establishSession = useEstablishSession();
  const errorRef = useRef<HTMLDivElement>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    // Validate on submit, then live-correct as the user fixes it. Validating on
    // every keystroke from the start scolds people mid-typing.
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const mutation = useMutation({
    mutationFn: login,
    // A 401 here means "wrong password", not "session expired" - keep the global
    // handler in providers.tsx out of it. See its `skipAuthRedirect` note.
    meta: { skipAuthRedirect: true },
    onSuccess: (response) => establishSession(response, nextPath ?? undefined),
    onError: () => {
      // Move focus to the message. Without this a screen-reader user submits and
      // hears nothing, because focus stays on a button whose label didn't change.
      requestAnimationFrame(() => errorRef.current?.focus());
    },
  });

  const onSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      // Clear a previous failure so the old message can't be mistaken for a new
      // one while the next attempt is in flight.
      mutation.reset();
      return form.handleSubmit((values) => mutation.mutateAsync(values).catch(() => {}))(
        event,
      );
    },
    [form, mutation],
  );

  return {
    form,
    onSubmit,
    submitting: mutation.isPending,
    error: mutation.error ? loginErrorMessage(mutation.error) : null,
    errorRef,
  };
}
