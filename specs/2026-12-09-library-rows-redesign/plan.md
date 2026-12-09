# Library rows and Quick Look redesign

|                                         |                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------- |
| **Status**                              | in-progress — built and validated; PRs open, not merged                         |
| **Progress**                            | 21 / 24 steps                                                                   |
| **Branch**                              | `improvement/library-rows-redesign` (bottom of a git-spice stack, see Delivery) |
| **Started**                             | 2026-12-09                                                                      |
| **Finished**                            | 2026-12-09 (build)                                                              |
| **Bugs found and fixed this iteration** | 5 / 5                                                                           |
| **Token baseline**                      | 2026-12-09T19:12:21Z                                                            |
| **Claude tokens used**                  | 57,805,851 processed, 19:12–20:40 UTC                                           |

Issue: [#276](https://github.com/mindaugaskasp/diff-bro/issues/276).

## Problem

A saved diff or snippet is slow to pick out of the sidebar, and Quick Look repeats
the same weaknesses.

1. The type mark is the quietest thing in a row: 9px mono letters in `--text-meta`
   on no well (`ui.css` `.monogram.glyph-well`), ragged in width (CL / TXT / JIRA).
2. Tag headers are heavier than the items under them: `.ts-head` is 12px/600 in
   `--text` (`TagSection.css`), a row name is 13px/500.
3. Every row is `--row-h-2` (42px), yet a snippet with no tags and no placeholders
   has an empty second line (`SnippetRowMeta.vue`).
4. A diff row and a snippet row share one silhouette and one ink.
5. Row tag words use `--text-dim`, which is under 4.5:1 on the panel on solar
   (3.99), nord (4.05), sepia (3.44) and bloom (4.31). The standard already says
   secondary text is `--text-meta`.
6. Quick Look: plain text gets no mark at all (`quickLook.js` blanks `lang`),
   `SNIPPET` is printed on every row (`QuickLookResults.vue` `.ql-kind`), nothing
   says what Enter does, pinned snippets are not on top (`snippetRows` sorts by
   `createdAt` only), and recently used tools are a click away behind Tools.

## Solution

One mark for one item everywhere it is listed: a type icon in a tinted well, hued
by what the item is (snippet, diff, received). The second line always names the
kind. Tag headers go quiet so the items lead. Quick Look takes the same mark,
drops its noise, and orders what is wanted first.

| option                                                    | why not                                                                                                               |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Stored content preview on line two (canvas ideas 3, 8, 9) | Content is encrypted at rest; a preview is new plaintext metadata. Decision 2: out, own issue with a security review. |
| +/− counts on a diff row (idea 4)                         | Same: a new stored field. Out.                                                                                        |
| Letters kept inside the well (board B)                    | Busier than a glyph; the exact language is already the word on line two.                                              |
| One-line rows (board D)                                   | Loses the kind in words.                                                                                              |
| Tags as dots only (board A)                               | Unreadable without knowing your own colours. Chosen for Quick Look only, where the row is one line.                   |
| Flat or time-grouped list (ideas 5, 6, 7)                 | Drops tag grouping or drag-to-reorder.                                                                                |
| Recent tools above the snippets in Quick Look (board R1)  | Four tool rows sit above the first snippet.                                                                           |
| Launcher as a macOS panel                                 | Belongs to #277 and was measured not to work. Not in this spec.                                                       |

## Scope

**In:**

- Sidebar snippet rows and saved-diff rows (Mine and Received): icon well, kind on
  line two, tag words in `--text-meta`, wider insets.
- Tag section headers: quiet style, chevron on hover or focus, count only when
  collapsed.
- A user-coloured row: 8% wash, the well takes the colour, no 3px bar. Sidebar and
  Quick Look.
- Home: pinned tiles and recent rows use the same icon in place of letters.
- Quick Look: icon well, no `SNIPPET` label, tags as dots, Enter hint on the
  selected row, key-hint footer, Pinned and Recent labels, three recent tools and
  All tools after the snippets.

**Out:**

- Any stored preview or change counts (decision 2).
- Saved diffs in Quick Look (decision 10).
- A ranking boost for pinned items while typing (decision 9).
- Key behaviour in Quick Look: Enter still edits, Cmd/Ctrl+C copies,
  Cmd/Ctrl+Enter opens in the main window.
- #277 (launcher raising the main window on a second display).

## Design

**Source of truth:** https://claude.ai/artifact/GjVsgVhcVdo17dXxPgJj7s
**Approved design:** page _Approved design_, signed off by the maintainer on
2026-12-09.

| artboard                     | shows                                                                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sidebar · on the live app    | Snippets and Diffs panels, light and dark, redesign patched onto the running app                                                                     |
| Quick Look · on the live app | The launcher with an empty search, light and dark                                                                                                    |
| Sidebar · every state        | Pinned, secret, long name with +N tags, New badge, hovered and collapsed headers, nested tag, hovered row, coloured row, expiring, expired, received |
| Quick Look · every state     | Typing, no match, tools open, copied                                                                                                                 |
| Stickies                     | Decisions, contrast for 20 themes, icon map                                                                                                          |

Pages _Ideas_, _Blend details_ and _Quick Look_ hold the rejected options.

Layout rules and tokens:

- **Well:** the existing `.glyph-well` at `--control-h-sm`, `--radius-lg`, with
  `--well-*` / `--glyph-*` by `data-hue` (`snippet`, `diff`, `received`). The quiet
  `.monogram.glyph-well` override in `ui.css` is removed. Icon at `--font-lg`
  through `<AppIcon>`. Edge `--tile-edge`, so contrast, beacon and volcano keep a
  keyline.
- **Line two:** kind word, then placeholder count, then tags as `.tag-word`, three
  then +N (`TAGS_BEFORE_MORE`) for both row kinds. All `--font-xs` in
  `--text-meta`. A received diff adds sender and the verified mark after the kind.
  The `Untagged` word on a diff row goes.
- **Lifetime chip** stays on line one.
- **Header:** `--font-xs`, 600, `--text-meta`, 24px, 6px above. Tag dot and star
  stay. Open: no count; chevron at the right on hover or `:focus-visible`, label
  to `--text` on hover. Collapsed: count and chevron always.
- **Insets:** rows 8px from each edge; row content and header label on one 18px
  line; a nested level steps in `--space-4` as today.
- **Coloured row:** `color-mix(in srgb, var(--snip-ink) 8%, transparent)`, no
  inset shadow; well `--snip-ink` 22% into `--bg-card`, glyph `--snip-ink` 45%
  into `--text`.
- **Quick Look:** rows keep the accent selection wash. Section label is the
  header style. Tool rows use a neutral well (`--btn-face`, `--text-hint`) and
  their group word in `--text-meta`. Footer is a `.band`, 34px, hairline above,
  `.ql-kbd` chips.
- **Icon map** (10 icons, 29 kinds): message (Claude prompt), link (URL), diagram
  (Mermaid), database (SQL), braces (JSON, YAML, XML, TOML, INI), grid (CSV,
  spreadsheet), code (HTML, CSS, TS, JS, Python, Go, Rust, Java, C++, C#, PHP,
  Ruby), terminal (shell, curl, Dockerfile), document (Markdown, plain text),
  list (Jira). An unknown language falls back to document.

### Theme verdict — all 20

Computed from `styles/themes.css` for every new pair: kind word, coloured-row
meta, Quick Look hint and hovered header against 4.5; glyph on well, coloured
well and tool well against 3.0. The note is the tightest pair on that theme.
`make theme-sweep` on the build is still the proof.

| theme    | ground | verdict | tightest text pair / non-text pair                            |
| -------- | ------ | ------- | ------------------------------------------------------------- |
| light    | light  | pass    | 9.15 coloured-row meta / 8.64 coloured well                   |
| dark     | dark   | pass    | 8.09 coloured-row meta / 6.22 coloured well                   |
| solar    | light  | pass    | 5.15 QL hint / 4.90 tool well                                 |
| neon     | dark   | pass    | 7.61 QL hint / 6.57 coloured well                             |
| nord     | dark   | pass    | 5.23 coloured-row meta / 4.04 coloured well                   |
| sepia    | light  | pass    | 4.84 coloured-row meta / 4.68 tool well                       |
| dim      | dark   | pass    | 6.65 QL hint / 5.64 coloured well                             |
| beacon   | dark   | pass    | 12.14 QL hint / 8.07 coloured well; well keeps `--tile-edge`  |
| meridian | light  | pass    | 6.64 coloured-row meta / 6.30 tool well                       |
| linen    | light  | pass    | 6.25 QL hint / 5.94 tool well                                 |
| bloom    | light  | pass    | 6.29 QL hint / 5.92 tool well                                 |
| nyan     | dark   | pass    | 9.29 QL hint / 6.37 coloured well                             |
| matrix   | dark   | pass    | 8.92 QL hint / 7.14 coloured well                             |
| contrast | light  | pass    | 11.80 QL hint / 10.04 coloured well; well keeps `--tile-edge` |
| volcano  | dark   | pass    | 14.02 QL hint / 8.25 coloured well; well keeps `--tile-edge`  |
| amber    | dark   | pass    | 6.67 QL hint / 5.93 coloured well                             |
| tide     | dark   | pass    | 7.44 QL hint / 5.70 coloured well                             |
| ember    | dark   | pass    | 7.32 QL hint / 5.95 coloured well                             |
| graphite | dark   | pass    | 6.87 QL hint / 5.92 coloured well                             |
| vector   | light  | pass    | 8.36 QL hint / 8.01 tool well                                 |

No accent-tinted glow is added, so neon, nyan and matrix have nothing to halo.
Two pairs failed on the first pass and were changed (decisions 15, 16).

## Security rules touched

None expected: no new IPC handler, no fs, no crypto, no dependency, no external
link, nothing new stored. Quick Look's recent tools read `settings.recentTools`,
which the settings store already loads through the existing `store:load`
channel. If the launcher window turns out not to load that store, the step
stops and the plan is amended rather than adding a handler quietly.

## Test plan

- **unit** — `tests/renderer/utils/rowKind.test.js`: every language id and diff
  format maps to an icon name that exists in `icons.js` and to a label key that
  exists in `en.json`; unknown falls back to document.
- **unit** — `tests/renderer/utils/quickLook.test.js`: `resultRows` with an empty
  query returns Pinned label, pinned, Recent label, the rest, Tools label, up to
  three recent tools, All tools; with a query returns no labels, match rank only,
  create row last; no pinned means no Pinned label; no recent tools means no
  Tools label.
- **unit** — keyboard: `useQuickLookKeys` selection skips label rows in both
  directions and never rests on one.
- **e2e** — `e2e/library-rows.spec.mjs`: a snippet row and a diff row each show
  an icon in a well and a kind word; an untagged, placeholder-free snippet still
  has a non-empty line two; an open header shows no count and gains its chevron
  on hover; a collapsed one shows both; row and header content share one left
  edge (bounding boxes).
- **e2e** — `e2e/quick-look.spec.mjs` extended: pinned snippet is the first
  result row; typing removes the labels; the selected row carries the Enter
  hint; the footer is visible; a recent tool opens on Enter.
- **e2e** — `e2e/row-tags-toggle.spec.mjs` still passes: with tag words off,
  line two keeps the kind.
- **theme sweep** — `scripts/theme-sweep.mjs` `SURFACES` gains: row well glyph,
  kind word, quiet header at rest and hovered, coloured row meta and well, Quick
  Look label, hint on the selected row, tool well, footer.
- **red → green** — each test above is written and watched failing before its
  step's code.
- **seed fixtures** — none. No new format or data shape.

## Docs impact

| surface                  | needed? | what changes                                                                                                     |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `README.md`              | no      | It names neither the row mark nor the launcher's order; `docs/features.md` does, and is updated.                 |
| `docs/screenshots/*.png` | yes     | Every frame showing the sidebar: `empty-state`, `diff-dark`, `diff-light`, `save-encrypted`, `spreadsheet-diff`. |
| `docs/roadmap.md`        | no      | Not a tracked roadmap item.                                                                                      |
| `docs/brand/roadmap.svg` | no      | Same.                                                                                                            |
| `docs/standards.md`      | yes     | A bullet stating the type icon, kind line, quiet header, inset and coloured-row rules.                           |
| `docs/features.md`       | yes     | Quick look-up: the shelf order, the Enter hint and the footer.                                                   |
| `docs/glossary.md`       | yes     | "Monogram" becomes "type icon"; add "kind".                                                                      |
| `design/components/`     | yes     | Regenerate `app.css`; `SnippetRow.dc.html` takes the new markup.                                                 |

## Delivery

| #   | slice                                            | branch                              | base   | PR  | status |
| --- | ------------------------------------------------ | ----------------------------------- | ------ | --- | ------ |
| 1   | Spec, render script, `rowKind` map, sidebar rows | `improvement/library-rows-redesign` | `main` |     |        |
| 2   | Quiet tag headers and insets                     | `improvement/library-rows-headers`  | 1      |     |        |
| 3   | Coloured row repaint                             | `improvement/library-rows-colour`   | 2      |     |        |
| 4   | Home uses the type icon                          | `improvement/library-rows-home`     | 3      |     |        |
| 5   | Quick Look rows, hint, footer                    | `improvement/quick-look-rows`       | 4      |     |        |
| 6   | Quick Look order: Pinned, Recent, recent tools   | `improvement/quick-look-order`      | 5      |     |        |
| 7   | Docs, screenshots, design kit                    | `improvement/library-rows-docs`     | 6      |     |        |

## Implementation plan

Slice 1

- [x] 1. Port the approval render to `design/render/276-library-rows-redesign.render.mjs` on `kit.mjs` (draft is in `design/render/out/276/`).
- [x] 2. Failing `rowKind.test.js`; then `utils/rowKind.js` (icon name + `labelKey` per language and diff format, pure). `languageMonogram.js` and its test stay until Home (slice 4) and Quick Look (slice 5) stop importing them; slice 5 deletes them.
- [x] 3. Add the missing icons to `icons.js` (message, database, terminal, document) and the kind labels to `en.json`; regenerate `en-XA.json`.
- [x] 4. Failing e2e for the row well and kind line; then `SnippetRow.vue` / `SnippetRowMeta.vue` / `SavedDiffRow.vue` and their CSS. Shared rules go in `ui.css`, not two scoped copies.
- [x] 5. Tag words to `--text-meta`; diff rows show three tags then +N; `Untagged` removed.
- [x] 6. Theme-sweep surfaces for the row; `make theme-sweep`.

Slice 2

- [x] 7. Failing e2e for header count, hover chevron and the shared left edge.
- [x] 8. `TagSection.vue` / `.css`: quiet header, chevron and count rules, insets.
- [x] 9. Sweep surfaces for the header at rest and hovered.

Slice 3

- [x] 10. Failing e2e: a coloured row has no inset shadow and its well carries the colour.
- [x] 11. `SnippetRow.css` and `QuickLook.css` coloured-row rules; one shared rule if both can use it.
- [x] 12. Sweep surfaces for the coloured row.

Slice 4

- [x] 13. Failing e2e: a Home snippet tile and recent row show an icon, not letters; a Home diff row shows its format icon.
- [x] 14. `HomePanel.vue` takes `rowKind`.

Slice 5

- [x] 15. Failing e2e for the launcher row: well, no `SNIPPET`, dots, hint on the selected row, footer.
- [x] 16. `QuickLookResults.vue` (split if it passes 250 lines), new footer component, `quickLook.js` stops blanking plain text.
- [x] 17. Hint and footer copy in `en.json` with `MOD` for the modifier; sweep surfaces.

Slice 6

- [x] 18. Failing `quickLook.test.js` cases for the order and labels.
- [x] 19. `resultRows` builds the sections; pinned comes from `favorite`; recent tools from `settings.recentTools`, capped at three.
- [x] 20. Failing keyboard test; selection skips label rows; `useQuickLook.js` must not grow past its ratchet (138 lines) — extract if needed.
- [x] 21. E2E for pinned-first, typing, and a recent tool opening.

Slice 7

- [x] 22. `docs/standards.md`, `docs/glossary.md`, `docs/features.md`.
- [x] 23. `make screenshots`; check each PNG by eye.
- [x] 24. Regenerate the design kit; update `SnippetRow.dc.html`.

## Decisions

| date       | decision                                                      | why                                                | rejected                                        |
| ---------- | ------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- |
| 2026-12-09 | 1. Blend direction                                            | Recognition without losing tag grouping or reorder | Ideas 1–8 as drawn                              |
| 2026-12-09 | 2. No stored preview or counts                                | Nothing new leaves the encrypted box               | Plaintext preview, counts only, decrypt per row |
| 2026-12-09 | 3. Mark changes in sidebar, Home and Quick Look               | One item, one look                                 | Sidebar only                                    |
| 2026-12-09 | 4. Icon in the well                                           | Calmer; language is the word beside it             | Letters in the well                             |
| 2026-12-09 | 5. Line two: kind, placeholders, tag words                    | Readable without knowing colours                   | Dots only, one line                             |
| 2026-12-09 | 6. Quiet headers, no chevron or count while open              | Items lead                                         | Chevron and count kept                          |
| 2026-12-09 | 7. Quick Look Q3                                              | Pinned first                                       | Q1, Q2                                          |
| 2026-12-09 | 8. Chevron on hover or focus; collapsed shows count + chevron | Collapse stays discoverable                        | Never shown; count on hover                     |
| 2026-12-09 | 9. Typing ranks by match only                                 | Enter stays predictable                            | Pinned boost, sections kept                     |
| 2026-12-09 | 10. No saved diffs in Quick Look                              | New behaviour, own spec                            | Add now                                         |
| 2026-12-09 | 11. Three recent tools in Quick Look                          | Maintainer request                                 | —                                               |
| 2026-12-09 | 12. Coloured row: 8% wash, coloured well, no bar              | The 16% wash and bar read as a selection           | Keep today's paint                              |
| 2026-12-09 | 13. Insets 8px, content on 18px                               | Rows read too tight                                | 6px / 16px                                      |
| 2026-12-09 | 14. Recent tools after the snippets (R2)                      | Snippets stay first                                | Tools on top (R1)                               |
| 2026-12-09 | 15. Tag words in `--text-meta`                                | `--text-dim` fails 4.5 on four themes              | Keep dim                                        |
| 2026-12-09 | 16. Hovered header label in `--text`                          | Meta on the hover face is 4.18 on nord             | Keep meta                                       |
| 2026-12-09 | 17. Well edge is `--tile-edge`                                | Keyline themes keep their contract                 | No edge anywhere                                |
| 2026-12-09 | 18. Diff rows show three tags then +N                         | One rule for both row kinds                        | Keep one tag on diffs                           |

| 2026-12-09 | 19. Header is `--control-h-sm` with `--space-1` above, not 24px + 6px | Same 30px rhythm, and the height stays on the control scale | A bespoke 24px box |
| 2026-12-09 | 20. A hovered header's count goes to `--text` with its label | The sweep measured the count at 4.18 on nord and 4.29 on sepia on the hover face | Leave it meta |
| 2026-12-09 | 21. The Tools header's Enter hint reads Show / Hide | The label vocabulary keeps Close for a tab or dialog, and the footer already says Close for Esc | Open / Close as drawn |
| 2026-12-09 | 22. The footer's Enter label follows the selected row | A fixed Edit is wrong on a tool or the create row | Fixed label |
| 2026-12-09 | 23. Launcher dots skip the automatic format tag | The icon already says it | Show every tag |
| 2026-12-09 | 24. The launcher only reads recent tools; a tool opened from Quick Look is not recorded | The launcher has no settings store and a second writer would race the main window's; recording it needs a cross-window channel, which is its own change | Write `settings` from the launcher |
| 2026-12-09 | 25. All tools lists every tool when opened, the recent ones included | The header's count stays true | Hide the recent ones from the expanded list |
| 2026-12-09 | 26. The seam above the first snippet goes | Labels divide the shelf, and a typed search is one ranking | Keep it while typing |

Decisions 17 and 18 were mine while writing the plan, approved with it. 19 and 20 were made during the build.

## Validation

- [x] `/validate` — seven findings fixed, one left open (a tool opened from
      Quick Look is not recorded as recent; decision 24). Full report in
      `quality-audit.md`.
- [x] `npm run check` — exit 0. 367 test files passed, 1 skipped. Coverage
      95.69% statements, 89.13% branches, 96.5% functions, 96.79% lines.
- [x] UI seen running — full e2e in the container on the top of the stack: 813
      passed, 4 skipped, 2 failed. The 2 were `saved-diff-tags.spec.mjs`
      asserting the Untagged word this design removes; fixed in slice 1 and
      rerun green with the row, Quick Look and colour specs (72 passed).
      Screenshots of the built sidebar and launcher were checked by eye.
- [x] `make theme-sweep` with the new surfaces — `library-row`, `tag-tree`,
      `snippet-colour`, `sidebar-home`, `launcher-rows`, `launcher-compose`
      pass on all 20 themes. The whole walk was not run to the end: it stops at
      the `run-pane` surface, whose Settings step waits on Escape closing the
      dialog, which is stale on `main` and outside this change.
- [x] every Docs-impact "yes" done.
- [x] token usage measured, header row filled.

Bugs found and fixed: hovered header count under 4.5 on nord and sepia; the
launcher sweep measuring one theme twenty times; the Untagged spec; the
screenshot script's Settings step; the design-kit generator's two stale paths.

### Token usage

| category    |         tokens |
| ----------- | -------------: |
| input       |            206 |
| output      |        116,321 |
| cache write |        201,598 |
| cache read  |     57,487,726 |
| **total**   | **57,805,851** |

**Outcome:** built in seven slices and validated locally. Not shipped until the
stack is merged and tagged.
