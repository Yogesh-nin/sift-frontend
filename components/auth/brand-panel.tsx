import { Quote, ShieldCheck, Sparkles } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";

/**
 * The left half of the auth screens.
 *
 * Every claim here is a product commitment recorded in PRODUCT.md, not marketing
 * invention. There is deliberately no customer count, no logo wall, and no
 * testimonial: PRODUCT.md's "Evidence on Hand" section is empty, and inventing
 * social proof for an auth screen is exactly the demo-only affordance principle 5
 * rules out.
 *
 * Hidden below `lg` rather than restacked — on a phone, the person wants the form,
 * and pushing it below a screenful of positioning is a worse experience than not
 * showing the positioning at all.
 */

const COMMITMENTS = [
  {
    icon: Sparkles,
    title: "Answers, not search results",
    body: "Ask in your own words and get a reply assembled from your team's own documents.",
  },
  {
    icon: Quote,
    title: "Grounded, or silent",
    body: "When the answer isn't in your documents, it says so rather than inventing one.",
  },
  {
    icon: ShieldCheck,
    title: "One organization's knowledge stays its own",
    body: "Access is checked per organization on every request, not just hidden in the interface.",
  },
] as const;

export function BrandPanel() {
  return (
    <aside className="relative hidden overflow-hidden bg-muted lg:flex lg:flex-col lg:justify-between lg:p-12">
      {/* Decorative wash. `aria-hidden` on a purely presentational layer that
          carries no information a screen reader would miss. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_40rem_at_15%_-10%,var(--color-primary-subtle),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-1/3 size-96 rounded-full bg-primary/5 blur-3xl"
      />

      <div className="relative">
        <Wordmark />
      </div>

      <div className="relative max-w-md">
        <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-foreground">
          Your team already wrote the answer down. Somewhere.
        </h2>
        <p className="mt-4 text-pretty text-sm leading-relaxed text-muted-foreground">
          Sift keeps your team&rsquo;s documents and answers questions from them —
          so finding something no longer depends on remembering which document it
          was in.
        </p>

        <ul className="mt-10 space-y-6">
          {COMMITMENTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3.5">
              <span
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-card text-primary ring-1 ring-border"
                aria-hidden
              >
                <Icon className="size-4" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-muted-foreground">
        Roles are per organization. You can belong to several, with a different
        role in each.
      </p>
    </aside>
  );
}
