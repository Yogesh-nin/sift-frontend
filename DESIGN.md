---
name: Sift
description: A Fluent 2 workspace in the Microsoft Teams register — brand top bar, icon rail, standing list pane, dense neutral surfaces.
colors:
  background: "oklch(0.9702 0 0)"
  foreground: "oklch(0.2686 0 0)"
  card: "oklch(1 0 0)"
  surface-2: "oklch(0.9851 0 0)"
  muted: "oklch(0.9551 0 0)"
  muted-foreground: "oklch(0.5103 0 0)"
  border: "oklch(0.9067 0 0)"
  control: "oklch(0.8628 0 0)"
  primary: "oklch(0.501 0.098 218)"
  primary-hover: "oklch(0.446 0.092 218)"
  primary-pressed: "oklch(0.398 0.084 218)"
  primary-foreground: "oklch(1 0 0)"
  primary-subtle: "oklch(0.958 0.021 218)"
  rail: "oklch(0.398 0.084 218)"
  rail-foreground: "oklch(1 0 0)"
  rail-muted: "oklch(0.855 0.028 218)"
  destructive: "oklch(0.505 0.191 26)"
  destructive-foreground: "oklch(1 0 0)"
  destructive-subtle: "oklch(0.964 0.019 26)"
  ring: "oklch(0.2686 0 0)"
  dark-background: "oklch(0.1776 0 0)"
  dark-foreground: "oklch(0.9219 0 0)"
  dark-card: "oklch(0.2274 0 0)"
  dark-surface-2: "oklch(0.2016 0 0)"
  dark-muted: "oklch(0.2795 0 0)"
  dark-muted-foreground: "oklch(0.7118 0 0)"
  dark-border: "oklch(0.3149 0 0)"
  dark-control: "oklch(0.4341 0 0)"
  dark-primary: "oklch(0.585 0.102 218)"
  dark-primary-hover: "oklch(0.641 0.104 218)"
  dark-primary-subtle: "oklch(0.288 0.045 218)"
  dark-rail: "oklch(0.2274 0 0)"
  dark-destructive: "oklch(0.712 0.164 25)"
typography:
  title-1:
    fontFamily: "Segoe UI Variable Display, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.2857
    letterSpacing: "-0.01em"
  title-2:
    fontFamily: "Segoe UI Variable Display, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "1.4286rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.005em"
  title-3:
    fontFamily: "Segoe UI Variable Display, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "1.1429rem"
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: "normal"
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4286
    letterSpacing: "normal"
  body-strong:
    fontFamily: "Segoe UI Variable Text, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.4286
    letterSpacing: "normal"
  caption:
    fontFamily: "Segoe UI Variable Text, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "0.8571rem"
    fontWeight: 400
    lineHeight: 1.3333
    letterSpacing: "normal"
  rail-label:
    fontFamily: "Segoe UI Variable Text, Segoe UI, -apple-system, system-ui, sans-serif"
    fontSize: "0.7857rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "normal"
  code:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
rounded:
  sm: "0.125rem"
  md: "0.25rem"
  lg: "0.375rem"
  xl: "0.5rem"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1.25rem"
  xl: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    padding: "0 0.75rem"
    height: "2rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-active:
    backgroundColor: "{colors.primary-pressed}"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 0.75rem"
    height: "2rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 0.75rem"
    height: "2rem"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0 0.625rem"
    height: "2rem"
  list-row:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "0.5rem 0.625rem"
  list-row-selected:
    backgroundColor: "{colors.primary-subtle}"
    textColor: "{colors.foreground}"
  top-bar:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.rail-foreground}"
    height: "3rem"
  rail:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted-foreground}"
    width: "68px"
  command-bar:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    height: "2.75rem"
---

# Design

The visual system for Sift: **Fluent 2, in the Microsoft Teams register.** Tokens
above are normative; the prose says how to apply them. Anything visual that
disagrees with this file is a bug in the code, not a variation.

## Overview

This is a deliberate execution of a named convention, not an invented world. The
brief was "like Microsoft Teams", so Fluent's published decisions win over taste,
and where a value looks arbitrary it is almost certainly Fluent's own token
carried across rather than approximated.

**Thesis:** a persistent workspace, not a document website. Navigation is a
standing left rail, the document list is a pane *beside* the content rather than
a page you leave, and nothing scrolls the window — each region scrolls itself.

Three properties define the look, and all three are easy to lose:

1. **Neutrals are pure gray.** Chroma is exactly `0`. A tinted neutral is the
   fastest way to stop reading as Fluent.
2. **Surfaces stack.** A gray canvas holds white content. Depth is layered fills
   plus a real paired shadow, never an outline.
3. **It is dense.** Root font size is 14px, controls are 32px tall, rows are
   two tight lines. Loosening the density turns it into a generic SaaS app
   wearing Fluent's colors.

**The accent is teal, not Teams purple.** It occupies Fluent's brand role
exactly — `primary` is brand80, hover darkens to brand70, pressed to brand60 —
so the product sits in Fluent's family without wearing Microsoft's brand color.
That direction inverts in dark mode, where Fluent lightens instead of darkening.

**Scene.** An engineer at a desk with this open all day beside other tools.
Light is the base; dark is a full token swap under `prefers-color-scheme`. There
is no theme toggle and no `data-theme` — no stored preference to hydrate, no
flash of the wrong theme. Adding one later means a `:root[data-theme="dark"]`
block in `app/globals.css` repeating the dark values; nothing outside that file
hardcodes a color, so no component would change.

**WCAG 2.2 AA is binding** (PRODUCT.md). Text pairs clear 4.5:1, non-text UI
clears 3:1, in both presentations.

## Colors

Every color is a CSS custom property in `app/globals.css`, exposed to Tailwind
through `@theme inline`. **No component hardcodes a color.**

- **`background`** — Fluent `neutralBackground3`, the canvas the panes sit on.
- **`card`** — `neutralBackground1`. Content surfaces, dialogs, inputs, the
  command bar. This is where reading happens.
- **`surface-2`** — `neutralBackground2`. The list pane and the rail: one step
  *down* from content, which is what makes the content read as the focus.
- **`muted`** — hover fill and skeletons. **`muted-foreground`** is secondary
  text and clears 4.5:1 on both `background` and `card`.
- **`border`** — `strokeNeutral2`, dividers. Decorative; **does not** reach 3:1.
- **`control`** — `strokeNeutral1`, control boundaries. Use this, never `border`,
  when an edge is the only thing marking something operable (WCAG 1.4.11).
- **`primary` / `primary-hover` / `primary-pressed`** — the brand ramp. Fluent
  moves *down* the ramp on interaction rather than fading with opacity; an
  opacity hover lets the surface behind bleed through and shifts the hue.
- **`primary-subtle`** — selected row fill. Never the only marker of selection.
- **`rail` / `rail-foreground` / `rail-muted`** — the top bar's brand chrome.
  Controls sitting on it tint *from it* (`rail-foreground/15`), never from the
  page; a card-colored control up there reads as a hole punched in the header.
- **`ring`** — focus. Deliberately **neutral, not brand**: a brand ring
  disappears against a brand-filled button, which is the control most likely to
  be focused first.

## Typography

Fluent specifies the **platform sans**, and on Windows that resolves to real
Segoe UI Variable. This is the one place the usual "self-host a face with a point
of view" rule is deliberately not followed: Segoe is not licensable for web
self-hosting off Microsoft's own properties, and substituting a different face
would be a more *designed* choice and a less *faithful* one. Non-Windows visitors
land on their own platform sans, which is the graceful degradation Fluent
intends. The stack lives in `--font-sans` / `--font-display`.

`html { font-size: 14px }` is load-bearing. Fluent's base is 14px and that single
number is most of why this reads as dense — every `rem` inherits it, so no
component has to remember to be small.

The ramp is exposed as utilities matching Fluent's own names: `text-title-1`
(28px), `text-title-2` (20px), `text-title-3` (16px), `text-body-strong` (14px
semibold), body (14px, the default), `text-caption` (12px). Display sizes differ
from body by **weight and size only** — never by family; Segoe UI Variable
switches its own optical size above 18px.

Two literal font sizes are intentional and are the only ones that should exist:
the rail label (`0.7857rem` / 11px, tighter than caption because it sits under a
20px icon in a 68px column) and inline code, which is sized in `em` (`0.85em`) so
it tracks whatever it is embedded in rather than snapping to a fixed step.
Fenced code uses the `code` token — a step below body, because Geist Mono renders
optically larger than Segoe at the same nominal size.

Prose is held to `68ch` in the document reading pane.

## Layout

- **Shell** (`components/app/app-shell.tsx`): `h-svh`, `overflow-hidden`. A 48px
  brand top bar, then a row of rail + content. `min-h-0` **and** `min-w-0` on the
  flex children is what actually permits per-region scrolling — without them a
  flex child refuses to shrink below its content and the window scrolls instead.
- **Top bar:** wordmark, org switcher, account menu. There is deliberately **no
  global search box**, iconic as that is in this form — search across documents
  is an M4 endpoint that does not exist, and PRODUCT.md forbids showing an
  unbacked capability. The title filter that does exist lives in the list pane,
  scoped to what it can actually search.
- **Rail** (`components/orgs/org-rail.tsx`): 68px, icon over label. Becomes a
  full-width bottom strip below `sm`, which is why the shell's row is
  `flex-col sm:flex-row`.
- **List pane:** 320px, `surface-2`, its own scroll. It lives in
  `app/orgs/[orgId]/documents/layout.tsx` rather than in a page so it stays
  mounted across `/documents`, `/documents/[id]` and `/documents/new` — that
  persistence is the entire point of the form. Hidden below `md` once a document
  is open.
- **Content pane:** `card`, its own scroll, with a 44px command bar pinned above
  it where the page's actions live.
- **Content is left-aligned, never centred.** Content in this shell is read
  against the rail; centring a capped measure inside a wide pane opens a dead
  gutter between the navigation and the first word, which is the most common way
  a rail layout ends up looking broken.

## Elevation & Depth

Fluent's ramp, verbatim, as `--shadow-2/4/8/16/28`. Every one is a **pair**: an
offset drop plus an ambient ring, which is what stops a raised surface from
looking like it floats with nothing beneath it. Shadows carry more of the work in
dark mode, where fill contrast between layers is weaker.

Most depth here comes from the fill stack (`background` → `surface-2` → `card`),
not from shadow. Reserve shadow for things that genuinely float: dialogs, menus,
popovers.

## Shapes

Fluent radii: `sm` 2px, `md` 4px, `lg` 6px, `xl` 8px. **`md` is the workhorse** —
buttons, inputs, list rows, menus. Nothing in this system is pill-shaped except
the account avatar and the rail's active-state bar.

## Components

- **`Button`** — sizes are Fluent's: `sm` 24px, `md` 32px (default), `lg` 40px.
  `primary` is the only filled button in a view. Command-bar actions use `ghost`
  plus one `primary`.
- **`Label`** — plain body text at full foreground contrast, which is Fluent's
  own choice: in a dense form the label sits close enough to its control that
  position already binds them, and dimming it just costs legibility.
- **`Field`** owns all id/aria wiring via a render-prop. The required asterisk
  sits *outside* `<Label>` so it stays out of the control's accessible name.
- **`AlertDialog`** — reserve for irreversible actions. It takes an `error` slot,
  and errors from the confirmed action **must** go there: the overlay covers the
  pane, so an error rendered by the calling screen is invisible exactly when it
  matters.
- **`DocumentRow`** — the selected row gets a tinted fill **and** a brand bar on
  its leading edge. Both, never one: a fill alone is a color-only cue.
- **`Markdown`** (`components/documents/markdown.tsx`) — the only place a
  document body becomes DOM, and the security boundary of the feature. Read its
  file comment before touching it.

## Do's and Don'ts

**Do**

- Keep neutrals at chroma 0.
- Stack surfaces `background` → `surface-2` → `card` and let the fill carry depth.
- Move down the brand ramp on hover/press; never fade a fill with opacity.
- Pair every color state cue with a non-color one — a bar, a weight, an icon.
- Left-align content against the rail.
- Put a pane's actions in its command bar, not at the bottom of a long form.
- Tint controls on the brand top bar from `rail-foreground`, not from the page.

**Don't**

- Don't loosen the density. 14px root, 32px controls, 4px radius. A 44px input
  here is a different design.
- Don't use a brand-colored focus ring; `--ring` is neutral for a reason.
- Don't scroll the window. Regions scroll; the shell is pinned.
- Don't centre a capped measure inside a wide pane.
- Don't add a global search box until there is an endpoint behind it.
- Don't put the list pane back inside a page — it must stay in the layout or it
  remounts and loses scroll, filter and loaded pages on every navigation.
- Don't add `rehype-raw` or `dangerouslySetInnerHTML`. Both are lint errors and
  both turn every document body into stored XSS.
- Don't use bare `getByLabel("Title")` in specs — the list pane is always mounted
  and "Search documents by title" collides. Pass `{ exact: true }`.
