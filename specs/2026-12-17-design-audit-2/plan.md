# Design audit II: eleven findings

|                                         |                              |
| --------------------------------------- | ---------------------------- |
| **Status**                              | in-progress                  |
| **Progress**                            | 0 / 16 steps                 |
| **Branch**                              | `improvement/design-audit-2` |
| **Started**                             | 2026-12-17                   |
| **Finished**                            |                              |
| **Bugs found and fixed this iteration** | 0 / 0                        |
| **Token baseline**                      | 2026-12-17T07:56:22Z         |
| **Claude tokens used**                  |                              |

Issue: #317. Review sheet: the second 2026-12-17 design audit (eleven findings, Before/After from
the live app in dark and light, each After in all 20 themes). The maintainer's instruction was
"implement all findings, release as v0.26.0", so the sheet is the approved design, as in #314, and
no canvas was drawn after it. The open details were settled in Decisions below instead of by
grilling; each is the maintainer's to overturn.

## Problem

- A text comparison counts its changes and offers no way to step through them: no control, key or
  menu row (`DiffPane.ts` reads `getLineChanges()` only for the totals).
- A row's context menu holds a colour and Secret (`SnippetColorMenu.vue`). Copy, Delete and
  "Show in folder" are unlabelled hover icons, and the last opens the same file from every row.
- A new passphrase is typed once, masked, in `SnippetPassphraseDialog.vue` and
  `ConfigBackupDialog.vue`. A typo locks the file for good.
- Every tab is one fixed width, so three tabs scroll the strip at 1280px (`TabBar.vue`).
- The `#` tag list is bare words: no colour, no count (`.scope-list`).
- Share says "Seal for", "5 keys", "no address", and keeps an empty strip above the list.
- Keyboard shortcuts: a medium dialog, 22 of 40 rows visible, no filter.
- Settings ▸ Logs has the filled, right-aligned row Storage lost in #314, and re-sells the offline
  guarantee in bold, against `docs/standards.md`.
- Settings ▸ Terminal puts Install under the command reference.
- Settings ▸ Languages draws a path field, Browse… and a limit for a language that is off.
- Settings ▸ Limits: "Max Text & code file (MB)". The rail's "Shortcuts" opens "Quick look-up".

## Solution

Each finding as the sheet drew it, from what exists: `.btn-square`, `.ctx-item`, `.tag-word`,
`.field-search`, `DialogShell` sizes, the Storage pane's folder row, the command registry.

| option                                              | why not                                                        |
| --------------------------------------------------- | -------------------------------------------------------------- |
| Change navigation as toolbar buttons                | The toolbar is full at 1280px; the count already lives below   |
| Passphrase: the eye alone                           | A masked typo is still possible when the eye is never pressed  |
| Tabs: shorten `tabTitle` itself                     | It is the default name of a saved diff since #314 D5           |
| Shortcuts: keep medium, add only the filter         | Forty rows still scroll                                        |

## Scope

**In:** the eleven findings.

**Out:** the eight "seen, not drawn" notes of the sheet. Change navigation in the structure, grid,
diagram and merge viewers (D1). A context menu for rows in Home and Quick Look.

## Design

**Source of truth:** <https://claude.ai/artifact/6yQ3WhKuUJC61oepzW3Mj7>, rendered by
`design/render/audit-1217b-proposals.render.mjs` against `b0e4e78a`.
**Approved design:** the same sheet, 2026-12-17, by "implement all findings".

| finding | shows                                                                    |
| ------- | ------------------------------------------------------------------------ |
| 01      | Status bar: "Change 2 of 6" between two arrows                           |
| 02      | Row menu: the row's actions in words, colour, Secret, Delete… apart      |
| 03      | Export all snippets: an eye in the field, Repeat passphrase              |
| 04      | Four tabs, none scrolled away, the open one whole                        |
| 05      | Tag list: dot, word, count                                               |
| 06      | Share: Share with, people, email                                         |
| 07      | Keyboard shortcuts: filter, two columns                                  |
| 08      | Logs: one sentence, plain buttons under the path                         |
| 09      | Terminal: Install beside the path                                        |
| 10      | Languages: three switches                                                |
| 11      | Limits: plain names, the unit after the field; the rail says Quick look-up |

Tokens: `--text-meta` and `--font-xs` (the position, a count, a unit), `--chip-h` (the arrows),
`--danger-text` (Delete…), `--field-face` / `--field-edge` (the filter), `--dialog-large`,
`--row-hover`, `--space-2`.

### Theme verdict — all 20

No new colour. One new pair: `--danger-text` on the menu's `--bg-raised`, which the sweep must
hold to 4.5 (step 13). Read by eye on the sheet's captures; the probes measure the built result.

| theme    | ground | verdict | note                                        |
| -------- | ------ | ------- | ------------------------------------------- |
| light    | light  | holds   | Delete… to be measured                      |
| dark     | dark   | holds   |                                             |
| solar    | light  | holds   | counts and units are `--text-meta`          |
| neon     | dark   | holds   | no accent glow added                        |
| nord     | dark   | holds   |                                             |
| sepia    | light  | holds   | as solar                                    |
| dim      | dark   | holds   |                                             |
| beacon   | dark   | holds   | the arrows and Install keep their keyline   |
| meridian | light  | holds   |                                             |
| linen    | light  | holds   |                                             |
| bloom    | light  | holds   |                                             |
| nyan     | dark   | holds   |                                             |
| matrix   | dark   | holds   | tag dots keep their own hue on the green    |
| contrast | light  | holds   | as beacon; Delete… to be measured           |
| volcano  | dark   | holds   | as beacon                                   |
| amber    | dark   | holds   |                                             |
| tide     | dark   | holds   |                                             |
| ember    | dark   | holds   |                                             |
| graphite | dark   | holds   |                                             |
| vector   | light  | holds   |                                             |

## Security rules touched

Rule 7, by removal only: "Show in folder" leaves each row and is offered once per panel; it still
calls `store:reveal` with a store name and no path. Rule 5 is not touched: the passphrase change is
renderer-side input checking, and what reaches `vault`/backup is the same string as before. No new
channel, fs call, dependency or external link.

## Test plan

- **unit** — at each mirrored path, for every file a finding touches or adds; new event logic
  (change stepping, passphrase matching, shortcut filtering) lives in a composable or `Domain/`
  with its own test. Frozen suites that pinned the old shape are moved to the new one.
- **e2e** — `Modules/Comparison/changeNav` (new), `Modules/Snippets` row menu, `Modules/Backup`
  and snippet export (mismatch blocks, the eye shows), `Modules/Tabs` (four tabs, no arrows),
  `App/Sidebar` tag list, `Modules/Sharing` share dialog, `App/AppMenu` shortcuts dialog,
  `Modules/Settings` logs, terminal, languages, limits; `Shared/Ui/Dialog/layout` stays green.
- **red → green** — none is filed as a bug; each behaviour test is still seen failing first.
- **seed fixtures** — none: no format and no stored shape changes.

## Docs impact

| surface                  | needed? | what changes                                                             |
| ------------------------ | ------- | ------------------------------------------------------------------------ |
| `README.md`              | check   | only if it names a moved control                                         |
| `docs/screenshots/*.png` | yes     | frames with the status bar, the tab strip or a changed dialog            |
| `docs/roadmap.md`        | no      | no track moves                                                           |
| `docs/brand/roadmap.svg` | no      | nothing moves                                                            |
| `docs/*.md`              | yes     | `features.md`: Show in folder is per panel; next and previous change     |

## Delivery

One branch and one PR, as #311 and #314 were: the findings share `en.json`, the shortcut list and
the theme sweep, and the maintainer asked for one release.

| #   | slice | branch                       | base   | PR  | status |
| --- | ----- | ---------------------------- | ------ | --- | ------ |
| 1   | all   | `improvement/design-audit-2` | `main` |     |        |

## Implementation plan

- [ ] 1. Change navigation: status bar, F7 / Shift+F7, both menus, palette (D1).
- [ ] 2. Tabs shrink before they scroll; a pair says a shared extension once (D4).
- [ ] 3. Row menu lists the row's actions; Show in folder moves to the panel menu (D2).
- [ ] 4. Tag list: dot, word, count (D5).
- [ ] 5. Passphrase field with an eye; new passphrases are repeated (D3).
- [ ] 6. Share dialog vocabulary and the empty strip (D6).
- [ ] 7. Keyboard shortcuts: large, two columns, filter (D7).
- [ ] 8. Settings ▸ Logs as Storage (D8).
- [ ] 9. Settings ▸ Terminal: Install beside the path (D9).
- [ ] 10. Settings ▸ Languages: an off language is its switch (D10).
- [ ] 11. Settings ▸ Limits labels and units; the rail says Quick look-up (D11).
- [ ] 12. `npm run check`.
- [ ] 13. `make e2e` and the theme sweep, with a probe for each changed surface.
- [ ] 14. `docs/features.md`, `docs/screenshots/`.
- [ ] 15. Validation.
- [ ] 16. PR, merge, tag `v0.26.0` (D12).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                              | why                                                    | rejected                  |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------- |
| D1  | 2026-12-17 | Next Change is F7 and Previous Change Shift+F7, in Edit in both menus, the palette and the shortcuts list. The status bar shows "Change n of m" between two `.btn-square` arrows at `--chip-h`, only on a text comparison with at least one change. It wraps at the ends. Structure, grid, diagram and merge viewers are out: the sheet's sentence about them is not built. | Monaco's own keys; the other viewers have no change list to walk yet | toolbar buttons           |
| D2  | 2026-12-17 | The row menu lists, in words, the actions the row already has (Copy, Favorite / Unfavorite, View Diagram where it applies), then Share… and Export as File… through the existing commands, then Colour and Secret, then Delete… apart in `--danger-text`. "Compare with…" is listed only if an existing action does it; otherwise it is left out. Saved-diff rows get the same menu from their own actions. Show in folder leaves the rows and is one item in each panel's ⋯ menu. | the sheet                                              | a new compare flow        |
| D3  | 2026-12-17 | One shared passphrase field with a show/hide eye, used by snippet export and import, backup and restore, and the Encrypt tool. Where a passphrase is being chosen (export, backup), a "Repeat passphrase" field must match before the primary enables; "Passphrases don't match" shows once the second field was edited. Opening an existing file keeps one field. | a typo there cannot be recovered                       | the eye alone             |
| D4  | 2026-12-17 | A tab is as wide as its name up to 220px and shrinks to 72px; the open tab does not shrink. The arrows show only when tabs at minimum still overflow. The tab label of a file pair with one extension reads "before ↔ after.csv"; `tabTitle`, the tooltip and the saved name keep both full names. | `tabTitle` is a saved diff's default name (#314 D5)    | shortening `tabTitle`     |
| D5  | 2026-12-17 | A tag in the `#` list is the sidebar's dot and word, with the number of items in that panel carrying the tag at the right in `--text-meta`.                                                                                                                            | the sheet                                              |                           |
| D6  | 2026-12-17 | Share dialogs say "Share with", "Search people…", "Has email", "{n} people", "No email", "Add person…". The picked strip takes no room while empty. The Keys panel and the Trusted keys dialog keep "keys": there the key is the subject.                                 | the label vocabulary: Share hands something to a person | renaming Keys             |
| D7  | 2026-12-17 | Keyboard shortcuts opens `large`, two columns, with a focused filter field where the sentence was; no match reads "No matches". Under 560px of dialog width it is one column.                                                                                          | the sheet                                              | filter in a medium dialog |
| D8  | 2026-12-17 | Logs: "Unexpected errors are written to this folder." Change folder… first and plain, then Reveal, Use default, Delete logs, left-aligned under the path, with the Storage pane's row class moved to a shared place rather than copied.                                  | #314 D10; the standards on re-selling the guarantee    |                           |
| D9  | 2026-12-17 | Terminal: Install (or Remove) is a plain `.btn` on the path's row. The intro is "Adds a `diffbro` command to your terminal."                                                                                                                                          | the sheet                                              |                           |
| D10 | 2026-12-17 | A language that is off shows its switch and name. Its path, Browse… and limit render once it is on.                                                                                                                                                                   | the sheet                                              | disabled controls         |
| D11 | 2026-12-17 | Limits rows read "Text or code file", "Spreadsheet", "Snippet", "Diff image height", with MB, MB, KB, px after the field. The pane's heading stays "Limits": the capture's "Largest size" would open a second nav/heading mismatch. The rail's "Shortcuts" becomes "Quick look-up", and the page id is unchanged. | a pane is titled as the rail names it                  | "Largest size"            |
| D12 | 2026-12-17 | The release is `v0.26.0`. The `v0.25.0` tag stays where it is, unreleased; its commits ship in this one.                                                                                                                                                              | maintainer: "release as v0.26.0"                       | moving `v0.25.0`          |

## Validation

- [ ] `/validate`
- [ ] `npm run check`
- [ ] UI seen running (`make e2e`, theme sweep)
- [ ] every Docs-impact "yes" done
- [ ] `make local-seed`: not applicable, no format
- [ ] token usage measured

### Token usage

| category    | tokens |
| ----------- | -----: |
| input       |        |
| output      |        |
| cache write |        |
| cache read  |        |
| **total**   |        |

**Outcome:**
