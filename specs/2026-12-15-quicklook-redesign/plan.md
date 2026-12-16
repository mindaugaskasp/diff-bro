# v0.24.0 — Quick Look redesign and four dialog sizes

Issue: #299. Ideas canvas: <https://claude.ai/artifact/2Wazg9o2AEZ8Aq3Yyxe1cX>.
Handoff: `specs/2026-12-15-v0.24-handoff/HANDOFF.md`.

## Problem

Quick Look is a flat 760×480 card that takes the same space for a one-word
lookup as for a tool; its footer offers keys that do nothing on the selected
row; three header heights; an accent glow on the selection; the whole library
listed as "Recent"; two cues for one copy and silence on a refused one; no face
for an empty or unreadable library. Dialogs use 13 widths for four jobs.

## Solution

The canvas's recommended v1 (I16, I12, I04, I01, I07, I13, I14, I03) plus mini
mode (I17), on by default; dialogs on four named sizes.

## Decisions

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D1  | Resize route per platform. macOS and Windows: a fixed transparent window (full card + 20px gutter), the card animated inside it, the empty area click-through (`setIgnoreMouseEvents(true, { forward: true })`, toggled by the page as the pointer enters or leaves the card). Linux: no forward on X11 and a black ground without a compositor, so the window is resized natively, grown before the card animates and shrunk after. One main-side function picks the route; each route gets an `e2e-perf` budget. |
| D2  | Measured before release: Linux in Docker (with and without a compositor), macOS by the maintainer (`E2E_VISIBLE=1`), Windows by a manual CI job. A measurement that disagrees with D1 changes the route, not the budget.                                                                                                                                                                                                                                                                                           |
| D3  | Mini mode grows to fit up to six results and does not shrink while typing; emptying the field collapses it to the bare field (Q2 c).                                                                                                                                                                                                                                                                                                                                                                               |
| D4  | Back from a tool or the compose sheet keeps the full card for the rest of the summons; emptying the field still collapses (Q3 a).                                                                                                                                                                                                                                                                                                                                                                                  |
| D5  | Settings ▸ Shortcuts ▸ Quick look-up: a switch "Start compact", on by default; off gives today's fixed card. Read on every summons.                                                                                                                                                                                                                                                                                                                                                                                |
| D6  | The bare field is the full card's surface at 64px: same raised face, rim, shadow, radius, keyline on contrast/beacon/volcano, no rule under it, no accent glow, no key chips. It is the 68px search band (D11), not 64, at the full card's width (not 640), so opening a tool only grows it down (maintainer, after testing).                                                                                                                                                                                      |
| D7  | A chevron icon button beside + toggles the shelf (down: show; up: collapse). ↓ on the empty bare field shows the shelf; inside the shelf ↓ moves the selection.                                                                                                                                                                                                                                                                                                                                                    |
| D8  | A dirty draft or an open tool comes back at full size on summons; a draft is marked **Draft** in its head. A draft still lives in memory only.                                                                                                                                                                                                                                                                                                                                                                     |
| D9  | Footer = what is selected (left) + only the keys that work on it, primary first (table below). Navigate and New leave the footer; Esc lives in the head. When narrow, the left side goes first, then hints from the right; the primary never clips.                                                                                                                                                                                                                                                                |
| D10 | Shelf: Pinned (all) · Recently edited (3 newest by `updatedAt`) · Recent tools (3) · Library · N (folded) · Tools · N (folded). Both folds closed on every summons; search ranks across everything.                                                                                                                                                                                                                                                                                                                |
| D11 | One header line: 68px in list, tool and compose, the standard `.ql-kbd` Esc chip.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D12 | Tool mode: ⌘↵ copies the tool's offered output and closes; ⌘S opens the compose sheet seeded with it. The footer's left names the tool's group.                                                                                                                                                                                                                                                                                                                                                                    |
| D13 | Copy cue: the row's well turns into a check, the footer reads "Copied _name_", the card leaves 600ms after the copy. A refused copy says "Couldn't copy" in the footer and the card stays. The toast and the row chip go.                                                                                                                                                                                                                                                                                          |
| D14 | States: empty library = start screen (No snippets yet · New, and the tools as tiles); no match = "No match" over the create row; unreadable library (stored text that does not parse as a library) = "Can't read the library" over the tools; kept draft = Draft; secret = lock mark + "Secret" in the footer. The first-three-summons key strip is out (it needs a stored counter).                                                                                                                               |
| D15 | Selection: `--select-wash` face, no keyline; hover `--row-hover`; keyline themes keep a `--border` ring on the selection. Lock mark on secrets, open-in-app mark on Claude prompt and Mermaid rows. Tool wells hued by group (`toolHue`).                                                                                                                                                                                                                                                                          |
| D16 | Motion: entrance `--motion-fast` (opacity + translateY), exit unchanged at `--motion-base`; a tool slides in from the right, compose from below, the list back from the left; the card's height eases at `--motion-fast`. All from tokens, so reduced motion zeroes it.                                                                                                                                                                                                                                            |
| D17 | Dialogs: `DialogShell` takes `size: 'small' \| 'medium' \| 'large' \| 'huge'` (380/460/720/1131 tokens); the `width` prop is removed so a typed width fails `vue-tsc`.                                                                                                                                                                                                                                                                                                                                             |
| D18 | 2026-12-16, design review D3 (`specs/2026-12-16-design-review/plan.md`): a row's tags are its first tag as a `.tag-word` with its label, then +N, right-aligned and capped at 96px, not bare dots. Maintainer: implement all.                                                                                                                                                                                                                                                                                      |

### Footer (D9)

| Selection                        | Left                                       | Keys                                   |
| -------------------------------- | ------------------------------------------ | -------------------------------------- |
| Snippet editable in the launcher | Snippet · _Language_                       | ↵ Edit · ⌘C Copy · ⌘↵ Open in Diff Bro |
| Secret / Claude prompt / Mermaid | Secret / Claude prompt / Snippet · Mermaid | ↵ Open in Diff Bro · ⌘C Copy           |
| Tool                             | Tool · _Group_                             | ↵ Open                                 |
| Tools or Library fold            | Tools / Library                            | ↵ Show / Hide                          |
| Create row                       | New snippet                                | ↵ Create                               |
| A tool open                      | _Group_                                    | ⌘↵ Copy and close · ⌘S Save as snippet |
| Compose                          | language picker                            | ⌘S Save · ⌘↵ Open in Diff Bro          |
| Bare mini field                  | no footer                                  | —                                      |

## Deferred

I02, I05, I06, I08, I09, I10, I11, I15 beyond head and footer; the key strip
of I14; keeping a draft across a main-window close.

## Plan

- [x] Dialogs on four sizes (D17)
- [x] Main: gutter window, click-through pointer channel, fit channel, route per platform (D1)
- [x] Card surface, selection, one header line (D6, D11, D15)
- [x] Context footer and tool keys (D9, D12)
- [x] Shelf and marks (D10, D15)
- [x] Copy cue (D13)
- [x] States (D14)
- [x] Mini mode and the Start compact switch (D3–D5, D7, D8)
- [x] Motion (D16)
- [x] e2e: replace "card is flat", mini mode, footer, copy cue, states; theme-sweep surfaces; perf budget
- [ ] Measure the resize per platform (D2). Linux (Docker, no compositor, native route): the compact card grows 70→356px and settles in 76ms over 5 frames, monotonic (`e2e/perf-quicklook-resize.spec.mjs`, budget 250ms). macOS: maintainer, `E2E_PERF=1 E2E_VISIBLE=1`. Windows: pending a manual CI run.
- [x] Docs: README, docs/standards.md (dialog sizes), glossary if a term is added
- [ ] `/validate`, `/audit`, PR

## Docs that go stale

README (Quick Look section), docs/standards.md (DialogShell `width`),
`QuickLook.css` / `launcherSize.ts` comments on the flat, fixed card.

## Findings

- The tool panel's output offer was stale under `KeepAlive`: back on a cached
  tool, ⌘S would have kept the last-mounted tool's output. Fixed red→green
  (`offerToolOutput.test.ts`).
- A summons inside the pause after a copy hid the card it had just brought
  back (the hide timer outlived `reset`). Fixed red→green.
- On the overlay route a display under about 560×840 places the window's
  transparent gutter up to 20px past the work area; the card itself stays put.

## After the maintainer's first test (2026-12-16)

- The compact card keeps the full card's width at every height, so a tool or
  the sheet only grows it down.
- ← on a sheet holding unsaved work asks "Discard draft?" beside Save; the
  work is dropped only on Discard, and writing on dismisses the question. It
  used to drop the draft silently.
- The diagram preview's resize edge carries a handle in `--btn-edge` (3:1 on
  all 20 themes, `e2e/mermaid-preview-grip.spec.mjs`); its default height is
  324px, 80% over 180.
- Renaming a tab lays the field over its label, so the tab keeps its size and
  the text its place (`e2e/tab-label-steady.spec.mjs`).
- `npm run dev` runs in its own `diffbro-dev` profile, seeded on first use.
- Exporting a view taller than the window no longer shows the diff running
  down: main lays a still picture of the window over it as a native
  `ImageView` (no web contents, so no new page or navigation surface; two channels, `image:freeze` and `image:thaw`, carry an empty request) for the
  length of the strip walk, and lifts it once the reader's place is back and
  drawn (`frozenFrame.ts`, `e2e/image-export-scroll.spec.mjs`). `capturePage`
  photographs the page alone, never the cover.
