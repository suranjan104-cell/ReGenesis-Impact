# The design system

One idea runs through every surface: **every number opens.** A figure here can
be taken apart until you reach the activity, the factor and the source. The
design shows that literally. One dot stands for a fixed amount, and a figure is
the dots it is made of.

## The rules

- **Three colours.** Sky, Carbon and Heat. Sky carries the opening of a page,
  a cover or a note. Carbon is type, dots and buttons. Heat marks one thing: a
  figure or a field that still needs a source, or a check that failed. If
  something is red and nothing is wrong with it, that is a bug.
- **Two faces.** Special Gothic for headings and large figures. Geist for
  everything else. Monospace is for code only.
- **Dots are data.** The homepage figure, the scope charts and the document
  covers count real amounts. The pictograms are drawn by the same code
  (`scripts/dots.js`), from the same dot.
- **Lines, not boxes.** Sections are divided by a rule and space. No cards,
  side stripes, shadows, blur, uppercase labels, section numbers or emoji.
- **Motion answers the reader.** It follows a scroll, a pointer or a choice.
  Nothing loops, nothing hides until it is scrolled to, and with reduced
  motion everything is drawn at once.

| | Light | Dark |
|---|---|---|
| Sky | `#A9D5F7` | `#10263B` |
| Heat, dots | `#EE3F0C` | `#FF6A3D` |
| Heat, text | `#B92F08` | `#FF8A66` |
| Ink | `#0B0F14` | `#EAF1F7` |
| Paper | `#FFFFFF` | `#111820` |
| Sunk | `#ECF1F5` | `#0B1016` |

## Where it lives

| Surface | How it gets the design |
|---|---|
| Homepage | the token block in `index.html`, `scripts/dots.js`, `scripts/home.js` |
| The tools | the same tokens, `styles/tools.css`, `scripts/tools.js` |
| Exported documents | `scripts/paper.js`, for all eight and the on-screen report. Literal colours, because a printed page never sees our tokens |
| `/app/` | `workspace-app/src/styles/tokens.css` |
| Guides, ESRS landing, research, demo | `styles/site.css`; the guides through `seo/build-guides.mjs` |
| Research briefings, page and PDF | `styles/briefing.css` on top of `site.css`, `seo/briefing/`, see below |
| `/platform/` | `platform-app/src/styles/tokens.css`, rebuilt |
| Covers and share image | `brand/covers.mjs`, `og-image.png` |

- **One theme key.** `rg_ws_theme` is shared by every page and read before the
  first paint, so a choice made anywhere holds everywhere.
- **Fonts are served from this site** (`fonts/`, SIL OFL).
  `test/static-pages.mjs` fails if a static page makes any third-party request.
- **The homepage figure is a real inventory.** `test/home-figure.mjs` fails if
  the numbers on it stop matching the calculator.

## Research briefings

One body, two outputs. The words and figures are written once, and the A4 PDF
is the web page laid out again, so the two cannot disagree.

| Step | File |
|---|---|
| The words | `seo/research/<slug>.html`, with `{{fig:NAME}}`, `{{art:KEY}}` and `{{cite:a,b}}` where a drawing or a source goes |
| The sources and the title block | `knowledge/research/<slug>.json` |
| The drawings | `seo/briefing/kit.mjs` for the dots, then `methodology-figures.mjs` and `board-figures.mjs`. The two data-heavy briefings draw theirs with `seo/charts.mjs` |
| The page | `node seo/build-briefing.mjs [slug]` or `node seo/build-research.mjs <slug>` |
| The PDF | `node seo/build-briefing-pdf.mjs <slug>`, after the page. It stops if anything does not fit |
| The covers and cards | `brand/covers.mjs`, written into the index and the home page by `seo/build-chrome.mjs` |

- **A dot has five tones:** solid, mid blue (`--mid`), ring, heat and faint. Solid
  is a yes, a ring is partly or the rest, heat is missing, faint is not
  assessed. Every figure prints its own key.
- **Sources are numbered in the order they are cited.** A source that is never
  cited, or a citation with no source, stops the build.
- **A briefing is a draft until every figure has been checked at its source.**
  A draft carries a banner and `noindex`, and `test/seo.mjs` keeps it out of
  the sitemap. A change to a published fact gets a dated corrections section.
- **`test/seo.mjs` checks that a card opens the briefing it names.**

Gates: `test/design-system.mjs`, `test/pages.mjs`, `test/workspace.mjs`,
`test/static-pages.mjs`, `test/home-figure.mjs`, `test/reports.mjs`.

---

Everything below is history. The palettes it describes are gone. It is kept
because the reasons for tokens, computed contrast and gates still apply.


## What was here before

Two `:root` blocks, neither adopted.

The first declared a `--sem-*` semantic layer, a set of primitives, and a note
saying migration would be incremental. It never happened: seventeen thousand
lines of `index.html` contained **one** `.rg-btn` and **zero** `.rg-card`. The
second was the biopunk palette the components actually used.

Underneath both:

| | before | after |
|---|---|---|
| distinct hex literals | 145 | 0 in stylesheets |
| distinct `rgba()` triplets | 574 | 0 in stylesheets |
| total colour decisions in CSS | ~2,400 | 0 |
| greens doing the job of an accent | 5 | 1 |
| off-whites doing the job of ink | 3 | 1 |
| ambers doing the job of a warning | 3 | 1 |
| muted-ink alphas in use | 9 (from .17 to .48) | 2 steps, both computed |

Nothing failed while that was true. That is the whole problem: **a design
system with no gate is a document, not a system.**

## The scheme

The homepage was rebuilt on a near-black neutral ground with hairline rules,
editorial type and one rare accent — and kept. The twelve tool pages were
still running the aurora-and-glass vocabulary it had been rebuilt to escape:
cards lifting 4px behind a 44px shadow and a 32px accent bloom, a nav blurring
28px at 180% saturation, headlines panning a five-stop gradient across
themselves on a nine-second loop, a hero stacking three coloured radial
washes, a 60-node canvas simulation and three 80px-blurred ellipses drifting
behind all of it.

The tools now sit on the homepage's ground. Depth is line weight and one flat
step of surface — the things that stay legible behind a table of numbers.

## Colour is split by job, not by name

There are two greens, and that is deliberate:

- `--acc` `#3BE38A` — text, icons, hairlines, focus. Judged on WCAG contrast:
  **11.77:1** on the page ground.
- `--acc-fill` `#16AD6E` — chart marks and button grounds. Judged on the
  categorical lightness band, where `--acc` fails at L 0.81.

The four fill hues are the categorical theme, validated with the dataviz
checker against this exact ground:

```
#16AD6E,#4187EE,#D9761F,#9163E6  on #0A0B0B
  [PASS] Lightness band      all 4 inside L 0.48–0.67
  [PASS] Chroma floor        all 4 >= 0.1
  [PASS] CVD separation      worst adjacent ΔE 22.9 (deutan)
  [PASS] Normal-vision floor worst adjacent ΔE 24.8
  [PASS] Contrast vs surface all 4 >= 3:1
```

Tritan separation on slot 1↔2 is 5.3, below the floor. That is legal here only
because identity is never carried by colour alone anywhere on this site: every
series is direct-labelled and every chart has a table view.

Status colours are reserved and never used as a categorical slot. Three of
them — critical, info and the fourth categorical — pass as a *mark* and fail as
*text* on a raised panel, so each has a `-tx` step lifted toward white until it
clears 5:1 on the lightest of the four grounds.

## The alphas are computed, not chosen

Ink at alpha .49 is the floor for 4.5:1 on the darkest ground and .51 on the
lightest of the four. The muted step sits at **.58**. Before this there were
nine different muted alphas in use and every one below .49 failed — which is
what the all-pages audit found, 95 times, on pages that had never been
measured.

## Two surfaces

The generated report renders inside the dark app as the light sheet it will
print as. That is not an exception to the system, it is its second surface,
with its own ink (`--pa-*`) — because dark-surface ink on paper is invisible.
The colour sweep proved the point by putting `--ink-2` (58% white) on the white
sheet and `--line-2` (22% white) on the table cells. Nothing failed, because
the report panel is hidden until someone generates a report.

## Where literals are still correct

Six functions build a **standalone** document — a print window, a PDF, a
retirement certificate. Those documents never see our `:root`, so a `var()` in
them resolves to nothing and the page prints unstyled. They keep their
literals, and the gate fails if a token leaks in.

Canvas is the mirror image: it cannot parse `var()`, so canvas charts read the
tokens at runtime through `rgTok()` instead of carrying their own hex — which
is how the emission pathway had ended up a different green from the accent
beside it.

## The gates

`npm test` runs both.

**`test/design-system.mjs`** — token-level, no browser:

1. no custom property in any stylesheet names itself (a cycle silently falls
   back to the inherited value, which is the right colour for the wrong reason
   until the day it isn't — and when `--bg-0` was rewritten to `var(--bg-0)`
   during the sweep, it took every token with it and dropped the entire
   application to browser defaults on a white ground);
2. both ink steps clear 4.5:1 on all four grounds, **computed here**;
3. every paper-surface step clears 4.5:1 on both the sheet and the tint;
4. the paper block references no dark-surface token;
5. the six standalone-document builders carry no token reference;
6. a ratchet on colour literals in stylesheets, currently **0**. Lower it when
   you take literals out; never raise it.

**`test/pages.mjs`** — all thirteen pages in a real browser, at 1440px and
390px:

1. contrast, compositing the full ancestor stack (these pages are translucent
   panels over a dark ground, so the first ancestor with a fill is not the
   background);
2. horizontal overflow, ignoring anything inside a scroll container;
3. console errors — a page that throws while rendering is a glitch even if the
   screenshot looks fine.

Every branch of both gates has been proved by deliberately breaking it.
