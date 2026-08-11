"use client";

import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { WelcomeFormModel } from "@/lib/hooks/use-welcome-form";

/**
 * "Name your workspace", as markup only. All behaviour is in `useWelcomeForm`.
 */
export function WelcomeForm({ model }: { model: WelcomeFormModel }) {
  const { form, onSubmit, loading, submitting, currentName, error, skip } = model;
  const { errors } = form.formState;

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Setting things up…
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {error ? <Alert title="That didn't save">{error}</Alert> : null}

      <Field
        label="Workspace name"
        error={errors.name?.message}
        hint={
          currentName
            ? "Usually your company or team name. You can change it later."
            : undefined
        }
        required
      >
        {(control) => (
          <Input
            {...control}
            {...form.register("name")}
            autoComplete="organization"
            placeholder="Acme"
            invalid={Boolean(errors.name)}
            disabled={submitting}
            // The field arrives pre-filled with the server's placeholder, so the
            // first keystroke should replace it rather than append to it.
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
          />
        )}
      </Field>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row-reverse">
        <Button type="submit" size="lg" loading={submitting} className="sm:flex-1">
          Continue
        </Button>
        {/* Skippable on purpose: nothing downstream breaks with the placeholder
            name, so blocking here would be a gate with nothing behind it. */}
        <Button type="button" variant="ghost" size="lg" onClick={skip} disabled={submitting}>
          Skip for now
        </Button>
      </div>
    </form>
  );
}
