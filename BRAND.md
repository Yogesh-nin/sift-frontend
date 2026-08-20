# Brand & Logo Brief - Sift

The document to hand a designer (or paste into a mark-generation tool) when the job is
"make the logo." Everything below is either quoted from `PRODUCT.md` (what the product
is) or measured out of `app/globals.css` (what the product already looks like). Where the
two disagree, that disagreement is flagged rather than smoothed over.

**Companion files:** `PRODUCT.md` owns product facts. `DESIGN.md` owns the UI system and
is normative for anything on screen. This file owns the *identity* - the mark, the lockup,
and the reasoning a designer needs. If this file and `DESIGN.md` disagree on a color,
`DESIGN.md` wins; the values here are transcriptions of it, in hex, for tools that can't
read `oklch()`.

---

## 1. The product, in one page

**Sift is a multi-tenant team knowledge base where a team's markdown documents become
answerable.** It holds the documents, makes them searchable by meaning rather than
keyword, and lets a person ask a question in plain language and get an answer built from
their own team's material - with the sources attached.

**Who it's for:** startup teams of 5-30. Engineers, founders, ops. Their working knowledge
is scattered across half-written docs, Slack threads, and people's heads. Nobody owns
documentation; everybody both reads and writes. The recurring moment is someone mid-task
needing an answer that exists *somewhere* in their own material, and not knowing which
document holds it - or whether it was ever written down at all.

**Success looks like:** a correct, sourced answer in one question, without first knowing
which document to open, and trusting it enough not to go verify it by hand.

### The one idea the mark has to carry

**Grounded answering over a strictly isolated corpus.**

A generic AI assistant answers from the world. A generic wiki search returns documents and
leaves the reading to you. Sift retrieves passages from *one organization's* documents,
answers from those passages, and **says it does not know when the answer isn't in them.**

Two halves, and both are load-bearing:

- **Convergence** - many scattered, uneven sources resolve into one answer.
- **Boundary** - that resolution happens strictly inside one organization's walls.
  Isolation is enforced on every query at the service layer, and `PRODUCT.md` principle 3
  says it should be *visible*, not merely enforced.

Refusing to answer is a product commitment, not a limitation. An identity that promises
omniscience is selling the wrong product.

### Personality

| It is | It is not |
|---|---|
| Precise, quiet, dense | Playful, bubbly, rounded |
| A working instrument, open all day beside other tools | A destination you visit |
| Trustworthy because it shows its sources | Trustworthy because it sounds confident |
| Engineering-adjacent, unfussy | Consumer-startup friendly |

The scene the visual system was designed for: *an engineer at a desk with this open all
day beside other tools.* The mark sits in a 48px browser-chrome-colored top bar next to a
Teams window. It should look at home there, not louder than it.

---

## 2. Inspiration - where the look already comes from

This is not a blank page. The UI system is a **deliberate execution of Fluent 2, in the
Microsoft Teams register** - the brief was "like Teams," so Fluent's published decisions
win over taste. The mark has to live inside that.

**What that means concretely, and what the mark inherits:**

- **Neutrals are pure gray - chroma exactly `0`.** A tinted neutral is the fastest way to
  stop reading as Fluent. The mark gets no warm gray, no cool gray, no off-black.
- **Depth is stacked fills, not outlines.** `background` → `surface-2` → `card`. Nothing
  in the system is defined by a stroke around it.
- **It is dense.** Root font size is 14px, controls are 32px, radii are 2/4/6/8px. A
  16px-radius squircle app icon would be from a different product.
- **The accent is teal, not Teams purple.** It occupies Fluent's brand role *exactly* -
  `primary` is brand80, hover darkens to brand70, pressed to brand60 - so the product
  sits in Fluent's family without wearing Microsoft's brand color. That's the entire
  color story, and it was a positioning decision before it was an aesthetic one.
- **Nothing is pill-shaped** except the account avatar and the rail's active bar.

**Reference points worth putting on a moodboard:** Fluent 2's own iconography (Microsoft's
regular/filled line system, 20px and 24px grids, 1.5-2px strokes); Linear and Height for
density and restraint; Notion's mark for how little a knowledge product's glyph needs to
say. **Not** on the moodboard: gradient meshes, glassmorphism, AI-brand purple-to-blue,
anything with a spark or a sparkle.

### The glyph that already exists

`components/brand/wordmark.tsx` ships a `BrandGlyph` today. It is a placeholder, but it is
a *reasoned* placeholder and it's the best starting sketch on hand:

- three ragged lines on the left, at 45% opacity - scattered sources
- they bend and converge into one horizontal line
- terminating in a filled dot - the single answer

24px viewBox, 1.75px stroke, round caps, `currentColor` only. It renders at 20px in the
top bar and inherits the rail's white.

---

## 3. What the mark must do

**Hard requirements** - a mark that fails any of these is not usable in this product:

1. **Legible at 16px, monochrome, single path weight.** Its first home is a 20px slot in
   a 48px top bar. Its second is a 16px favicon.
2. **One color, inherited.** The current glyph is pure `currentColor` and everything
   downstream depends on that - it renders white on the teal rail in light mode and near-
   white on a dark rail in dark mode with no second asset. A two-tone mark doubles the
   asset count and breaks the `currentColor` contract.
3. **Works white on `#005165`** (the light-mode brand top bar) **and on `#1c1c1c`** (the
   dark-mode top bar, which is *not* teal - Fluent drops the brand chrome on dark).
4. **Independent of the letter S.** See the constraint below - this is the big one.
5. **Square-croppable to an app icon / favicon** without the wordmark.

**Where it appears:** top bar wordmark (glyph 20px + name), favicon, `/login` and
`/signup` brand panel (the one place it can be large), an eventual OG image.

### The lockup

Current spec, from the code: glyph at 20px, name at `text-title-3` (16px / weight 600,
Segoe UI Variable Display), horizontal, vertically centered, **7px gap** - Tailwind's
`gap-2` is `0.5rem` and the root is 14px, so a spacing unit here is 3.5px, not 4px. That
7px is worth checking optically rather than inheriting; it was a side effect of the
density base, not a decision.

Deliver: horizontal lockup, glyph alone, and a stacked lockup if it survives one.

---

## 4. Color

Source of truth is `app/globals.css`, in `oklch()`. Hex below is the closest sRGB
rendering, for tools that need it. **Do not paste hex back into the CSS** - the tokens are
authored in oklch on purpose, and the round trip loses precision.

### Brand ramp - light

| Token | oklch | Hex | Role |
|---|---|---|---|
| `--primary` | `oklch(0.501 0.098 218)` | **`#007088`** | The brand color. Fluent brand80. |
| `--primary-hover` | `oklch(0.446 0.092 218)` | `#005F76` | brand70 - hover darkens |
| `--primary-pressed` | `oklch(0.398 0.084 218)` | `#005165` | brand60 - pressed |
| `--rail` | `oklch(0.398 0.084 218)` | **`#005165`** | The brand top bar. Same as pressed. |
| `--primary-subtle` | `oklch(0.958 0.021 218)` | `#E2F5FB` | Selected-row tint |
| `--rail-muted` | `oklch(0.855 0.028 218)` | `#BCD4DC` | Inactive text on the rail |

**If one number is "the brand color code," it is `#007088`.** Hue 218 in oklch - a deep,
desaturated teal-cyan. Chroma is deliberately low (0.098); this is not a vivid teal.

### Brand ramp - dark

Fluent *lightens* the brand on dark rather than keeping brand80, so a filled control stays
legible against the raised surface behind it. The direction of the ramp inverts.

| Token | oklch | Hex |
|---|---|---|
| `--primary` | `oklch(0.585 0.102 218)` | **`#118AA4`** |
| `--primary-hover` | `oklch(0.641 0.104 218)` | `#2A9BB6` |
| `--primary-pressed` | `oklch(0.693 0.101 218)` | `#44ABC6` |
| `--primary-subtle` | `oklch(0.288 0.045 218)` | `#09303A` |
| `--rail` | `oklch(0.2274 0 0)` | `#1C1C1C` (neutral - the brand chrome drops away) |

### Neutrals - chroma 0, both themes

| Role | Light | Dark |
|---|---|---|
| Canvas (`background`) | `#F5F5F5` | `#111111` |
| Content surface (`card`) | `#FFFFFF` | `#1C1C1C` |
| Secondary pane (`surface-2`) | `#FAFAFA` | `#161616` |
| Text (`foreground`) | `#262626` | `#E5E5E5` |
| Secondary text (`muted-foreground`) | `#666666` | `#A2A2A2` |
| Divider (`border`) - decorative | `#E0E0E0` | `#313131` |
| Control edge (`control`) | `#D2D2D2` | `#515151` |

Semantic red (`destructive`) is `#B91A21` light / `#F8736C` dark. It is **not** part of
the identity and must never appear in the mark.

### Measured contrast

WCAG 2.2 AA is binding on every screen (`PRODUCT.md`), so these are constraints, not notes.

| Pair | Ratio | |
|---|---|---|
| `#007088` on white | 5.72:1 | ✅ AA text |
| `#007088` on `#F5F5F5` | 5.24:1 | ✅ AA text |
| White on `#007088` | 5.72:1 | ✅ AA text |
| White on `#005165` (the rail) | 8.88:1 | ✅ comfortable |
| `#007088` on `#E2F5FB` | 5.09:1 | ✅ AA text |
| `#118AA4` on `#1C1C1C` (dark) | 4.22:1 | ⚠️ AA for large text / non-text only |
| White on `#118AA4` (dark filled) | 4.04:1 | ⚠️ **below 4.5:1 for 14px text** |

The last row is a real finding, flagged rather than fixed here: `DESIGN.md` states text
pairs clear 4.5:1 in both presentations, and a dark-mode filled primary button does not.
It's a UI issue, not an identity one - but it means **the mark must not depend on white-
on-teal at small sizes in dark mode.** On dark, the mark sits on a neutral rail anyway.

---

## 5. Typography

The system uses the **platform sans** - `Segoe UI Variable Display` / `Segoe UI Variable
Text`, falling back to `-apple-system` / `system-ui`. This is Fluent's own instruction and
the one place the usual "self-host a face with a point of view" rule is deliberately not
followed: Segoe isn't licensable for web self-hosting outside Microsoft's properties, and
substituting a different face would be a more *designed* choice and a less *faithful* one.

**Consequence for the wordmark, and it's a sharp one:** the UI cannot render the wordmark
in a licensed face, so **the wordmark must either be drawn (an SVG lettering asset) or
accept the platform sans.** Today it's live text at 16px/600. If the designer draws custom
letterforms, they ship as SVG and the text version stays as the accessible name.

If a companion display face is proposed for marketing surfaces only, it must not leak into
the app - `DESIGN.md` forbids a third family on screen.

Mono, where numbers or tokens appear: `Geist Mono`.

---

## 6. Concept directions

Four, in the order they're worth exploring. All monochrome, all 24px grid, 1.75px stroke,
round caps - Fluent's own construction.

**A. Convergence — ✅ SELECTED (2026-08-16)**
Scattered uneven lines on the left resolve into one line, terminating in a filled dot.
Says: many messy sources → one answer. The dot is the answer and reads as a period - a
statement, not a question. Now the mark: it is the only direction with drawn assets, it
already survives every required proof, and it is what the app has been shipping.
Refinement still open: make the left-hand scatter genuinely ragged rather than three even
rules. B, C and D below stay recorded as the alternatives that were considered, not as
live proposals.

**B. Boundary + convergence**
The same resolution, contained inside a rounded square at 4-6px radius. Says isolation
explicitly - the second half of the positioning - and it's the one that most naturally
becomes an app icon. Risk: containers make small marks muddy fast.

**C. The citation**
A mark built on the bracket - a passage marked, lifted, attributed. Says *sourced*, which
is the thing the product is actually selling, and no competitor in this space owns it.
Risk: brackets read as "code," and this is not a developer tool.

**D. The threshold** *(the risk)*
Two forms where one deliberately stops short of the other - "grounded or silent" made
visual. The most honest possible mark for this product, and the hardest to make legible.
Worth one exploration; not worth forcing.

### A direction that is explicitly out

**No sieves, meshes, funnels, filters, or falling particles.** Two reasons, and the first
is decisive:

- **The name "Sift" is provisional** (`PRODUCT.md`, Brand Commitments). A mark that
  illustrates sifting dies with the name.
- A sieve says *reduction* - throwing most of it away. The product does the opposite: it
  *resolves* many sources into one answer and shows you all of them.

Likewise: no magnifying glass (that's keyword search, which is what this isn't), no brain,
no robot, no spark, no chat bubble.

---

## 7. Constraints

- **The name is provisional.** Do not build an identity that depends on the word "Sift,"
  a wordmark that only works with those four letters, or copy that puns on sifting. The
  glyph must stand alone and survive a rename.
- **Never fabricate evidence.** There are no customers, no metrics, no testimonials, no
  press. Any brand surface using content must use plainly-labeled placeholder material.
  Never invent a customer name, a number, a quote, or a logo wall.
- **No meaning by color alone**, anywhere (WCAG 2.2 AA, binding).
- **Don't promise capabilities that don't exist.** No brand surface may imply file upload,
  PDF import, integrations, billing, per-document permissions, or password reset.
- **Motion:** anything animated must honor `prefers-reduced-motion`.

---

## 8. Assets and deliverables

### Where the mark lives now

| File | What it is |
|---|---|
| `components/brand/wordmark.tsx` | **The mark in the app.** `currentColor`, 24px grid. `BrandGlyph` + `Wordmark`. |
| `public/logos/glyph.svg` | **The master**, same drawing as a standalone file, `currentColor`. Edit here, re-export from here. |
| `app/icon.svg` | Browser-tab icon. 20px grid, hardcoded `#007088` with a `prefers-color-scheme` swap to `#44ABC6`. |
| `app/icon1.png` | 32×32 raster fallback for browsers that won't take an SVG favicon. Same drawing, rasterised. |
| `app/apple-icon.png` | 180×180 home-screen icon: full-bleed `#005165` tile, white mark. |
| `public/logos/glyph-A*.svg` | Colored proofs from handoff — 72px teal, 20px teal, 20px `#E5E5E5`, 20px white. Reference only. |

**Never import a colored export into the app.** `currentColor` is what lets one asset
serve both themes; a hardcoded file turns that into two assets and a theme check.

The two icon files intentionally differ from the master in weight and opacity, not in
shape - see "optical adjustments" below. Change the shape in one and change it in all four.

### Optical adjustments already made

- **`app/icon.svg` is on the 20 grid, not 24.** Same geometry, but a 1.75 stroke in a
  20-unit box is ~20% heavier in relative terms. That is the small-size adjustment this
  brief asked for, and it matches the weight the 20px handoff export already used.
- **Scatter opacity is 0.6 in the favicon, 0.45 everywhere else.** At 16px the 0.45 strokes
  vanish and the mark reads as one line plus a dot - a different drawing. Don't lower it
  back for consistency; the inconsistency is the point.
- **The apple icon is a tile, not a transparent mark.** iOS composites a touch icon over
  black, so a transparent export would put a teal mark on a black square on the home screen.
- **`app/icon.svg` carries its colors twice** - as presentation attributes *and* in its
  `<style>` block. Not sloppiness: a favicon is drawn by the browser's icon pipeline, not
  by the page, and that pipeline doesn't apply internal stylesheets everywhere. With the
  color living only in a class, the strokes resolve to `none` and the tab shows an empty
  square. The attributes are the floor; the `<style>` only has to win the dark case, which
  it does because CSS outranks presentation attributes.

### Still open

- [x] Primary glyph - SVG, 24px grid, single path color (`currentColor`)
- [x] 16px/20px optical adjustment
- [x] Horizontal lockup (glyph + name) - shipping, gap still 7px by inheritance
- [x] Browser-tab icon, both tab-strip themes
- [x] Apple touch icon
- [x] White-on-`#005165` and white-on-`#1C1C1C` proofs
- [x] Raster fallback for browsers that won't take an SVG favicon (`app/icon1.png`)
- [ ] Gap in the lockup set **optically** rather than inherited from the 3.5px spacing unit
- [ ] Stacked lockup, if it survives one
- [ ] Ragged-scatter refinement (the one open note on Direction A)
- [ ] Clear-space rule and minimum sizes
- [ ] An OG/social image template

The default `create-next-app` `favicon.ico` was **deleted**, not replaced: a `favicon.ico`
in `app/` answers `/favicon.ico` and would outrank `icon.svg` in browsers that request it.

---

## Known discrepancy to resolve

`PRODUCT.md` → Brand Commitments still says: *"There is no logo, palette, typeface, or
voice guide yet; nothing visual is committed."* That was true when it was written and is
now **stale on two of four counts** - `DESIGN.md` commits both a palette (teal, hue 218,
in Fluent's brand roles) and a typeface stack (platform sans, per Fluent). Only the logo
and the voice guide are genuinely open. Update that paragraph when the mark lands, so the
next person reading `PRODUCT.md` doesn't design against a blank slate that isn't blank.
