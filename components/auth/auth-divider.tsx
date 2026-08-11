/**
 * "or" rule between the OAuth button and the email form.
 *
 * The rules are `aria-hidden` and the word is real text, so a screen reader hears
 * "or" once instead of two unlabelled separators around it.
 */
export function AuthDivider({ label = "or" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-6">
      <span className="h-px flex-1 bg-border" aria-hidden />
      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="h-px flex-1 bg-border" aria-hidden />
    </div>
  );
}
