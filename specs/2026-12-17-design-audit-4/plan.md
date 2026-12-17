# Design audit IV: fourteen findings

|                                         |                              |
| --------------------------------------- | ---------------------------- |
| **Status**                              | in-progress                  |
| **Progress**                            | 0 / 19 steps                 |
| **Branch**                              | `improvement/design-audit-4` |
| **Started**                             | 2026-12-17                   |
| **Finished**                            |                              |
| **Bugs found and fixed this iteration** | 0 / 0                        |
| **Token baseline**                      | 2026-12-17T14:46:37Z         |
| **Claude tokens used**                  |                              |

Issue: #321. Review sheet: the fourth 2026-12-17 design audit (fourteen findings; every Before has
its problem spots numbered, every After is the live app patched, in dark and light and in the other
18 themes). The maintainer's instruction was "implement all findings and release", so the sheet is
the approved design, as in #317 and #319, and no canvas was drawn after it. That instruction also
answers the two decisions the issue left open (D6, D10). The remaining details are settled in
Decisions below instead of by grilling; each is the maintainer's to overturn.

## Problem

- Paste mode puts Compare before Cancel, centred; every dialog has the main button last, at the right.
- Open Left, Open Right, Save and Share in the File menu open a picker or dialog with no ellipsis.
- A tool is "JWT Decode" in the Tools menu and "JWT" on its tile and dialog; the palette has a third set.
- "Close All" in the tab menu is bold accent blue; "Delete…" in the row menu is red.
- Home and Keys each write their own no-result sentence and offer no Clear search.
- A plain word in the sidebar search drops a tag list over the panel's header.
- A snippet with no history says "No earlier versions yet" and still draws a full diff.
- Save has an icon on a comparison and none on a snippet.
- Export as image stretches its three buttons across the row.
- Diffs and Snippets have a 52px header band, Tools a second magnifier, Keys a bare count.
- Settings ▸ Tours is the only pane with small-capital headings.
- Storage ▸ Backups: "OLDER THAN · 1 week · 2 weeks · Nothing that old" never says delete.
- Settings ▸ Claude is one checkbox, "Enable Claude MCP connection".
- The Regex tool's flags are six bare letters.

## Solution

Each finding as the sheet drew it, from what exists: `.dialog-actions` ordering, the menu map,
`SidebarNoMatches`, `.ctx-item`, `--danger-ink`, `.setting-note`, `--chip-h`.

| option                                    | why not                                             |
| ----------------------------------------- | --------------------------------------------------- |
| 03: rename the tiles to the menu's names  | a tile holds one short line (#144 Q7)               |
| 04: make "Delete…" accent, as "Close All" | the standards keep the accent off labels            |
| 06: keep the list, move it under the head | it still opens for a word that was not a tag search |
| 13: a longer explanation in the pane      | the sentence already exists in the confirmation     |

## Scope

**In:** the fourteen findings.

**Out:** the sheet's "seen, not drawn" list. Change stepping outside the text view. Renaming
Settings' Close.

## Design

**Source of truth:** <https://claude.ai/artifact/PJY1zSd8s8oPrWppkmBfYK>, rendered by
`design/render/audit-1217d-proposals.render.mjs` against `cb9e2a24`.
**Approved design:** the same sheet, 2026-12-17, by "implement all findings and release".

| finding | shows                                                                |
| ------- | -------------------------------------------------------------------- |
| 01      | Paste mode: Cancel then Compare, right-aligned under Changed         |
| 02      | File menu: Open Left…, Open Right…, Save…, Share…                    |
| 03      | Tools menu with the tiles' names                                     |
| 04      | Tab menu: Close All in the row menu's red, normal weight             |
| 05      | Home and Keys: "No matches · Clear search"                           |
| 06      | Sidebar search: a plain word filters; the tag list waits for #       |
| 07      | History with one version: the sentence, no diff                      |
| 08      | Snippet toolbar: Save with its icon                                  |
| 09      | Export as image: buttons at their width, right-aligned               |
| 10      | Sidebar headers at control height; one Tools search; Keys count chip |
| 11      | Tours: headings as every other pane                                  |
| 12      | Backups: "Delete backups older than"                                 |
| 13      | Claude: a plain label and the existing sentence under it             |
| 14      | Regex: each flag chip says what it does                              |

Tokens: `--danger-ink`, `--text-meta`, `--font-sm`, `--font-xs`, `--chip-h`, `--control-h-sm`,
`--space-1`…`--space-3`. No new colour and no new token.

### Theme verdict — all 20

One pair moves: "Close All" becomes `--danger-ink` on the menu's `--bg-raised`, the pair #317 D14
measured (worst 5.79, sepia). Everything else re-arranges text and faces that already sit together.
Read by eye on the sheet's strips; the sweep measures the built result (step 16).

| theme    | ground | verdict | note                                   |
| -------- | ------ | ------- | -------------------------------------- |
| light    | light  | holds   |                                        |
| dark     | dark   | holds   |                                        |
| solar    | light  | holds   | flag names and counts in `--text-meta` |
| neon     | dark   | holds   | no accent label left in a menu         |
| nord     | dark   | holds   |                                        |
| sepia    | light  | holds   | as solar                               |
| dim      | dark   | holds   |                                        |
| beacon   | dark   | holds   | flag chips keep their keyline          |
| meridian | light  | holds   |                                        |
| linen    | light  | holds   |                                        |
| bloom    | light  | holds   |                                        |
| nyan     | dark   | holds   |                                        |
| matrix   | dark   | holds   |                                        |
| contrast | light  | holds   | as beacon                              |
| volcano  | dark   | holds   | as beacon                              |
| amber    | dark   | holds   |                                        |
| tide     | dark   | holds   |                                        |
| ember    | dark   | holds   |                                        |
| graphite | dark   | holds   |                                        |
| vector   | light  | holds   |                                        |

## Security rules touched

None. 13 moves an existing sentence about what the Claude connection can read from the
confirmation into the pane as well; the grant, the confirmation and what is shared do not change.
No channel, fs call, dependency or external link.

## Test plan

- **unit** — at each mirrored path for every file touched; `tests/menuMap.fixture.ts` and the
  command characterisation suite move with 02 and 03.
- **e2e** — paste mode action order and alignment (measured); both menus' labels; tab menu colour
  equals the row menu's; Home and Keys no-match with Clear search; a plain word opens no tag list
  and `#` does; history with one version shows no diff; snippet Save has an icon; image export
  buttons right-aligned at their own width; sidebar header heights; Tours headings; backups label;
  Claude pane sentence; regex flag chips. `Shared/Ui/Dialog/layout` stays green.
- **red → green** — none is filed as a bug; each behaviour test is still seen failing first.
- **seed fixtures** — none.

## Docs impact

| surface                  | needed? | what changes                                                                               |
| ------------------------ | ------- | ------------------------------------------------------------------------------------------ |
| `README.md`              | check   | only if it names a renamed menu item                                                       |
| `docs/screenshots/*.png` | yes     | frames with a sidebar header or the toolbar                                                |
| `docs/roadmap.md`        | no      |                                                                                            |
| `docs/brand/roadmap.svg` | no      |                                                                                            |
| `docs/*.md`              | yes     | `standards.md` (sidebar headers, paste mode's row); `features.md` (menu names, tag search) |

## Delivery

One branch and one PR, as #317 and #319 were. Released as one tag once merged (D15).

| #   | slice | branch                       | base   | PR  | status |
| --- | ----- | ---------------------------- | ------ | --- | ------ |
| 1   | all   | `improvement/design-audit-4` | `main` |     |        |

## Implementation plan

- [ ] 1. Paste mode: Cancel, then Compare, right-aligned (D1).
- [ ] 2. File menu ellipses, both menus (D2).
- [ ] 3. One name per tool in menu, palette, tile and dialog (D3).
- [ ] 4. One look for a menu's risky item (D4).
- [ ] 5. Home and Keys use the shared no-match (D5).
- [ ] 6. The tag list opens after # only (D6).
- [ ] 7. History with nothing to compare shows no diff (D7).
- [ ] 8. Save carries its icon on a snippet (D8).
- [ ] 9. Export as image: an ordinary action row (D9).
- [ ] 10. Sidebar headers (D10).
- [ ] 11. Tours headings (D11).
- [ ] 12. Backups prune label (D12).
- [ ] 13. Claude pane (D13).
- [ ] 14. Regex flags (D14).
- [ ] 15. `npm run check`.
- [ ] 16. `make e2e` and the theme sweep.
- [ ] 17. `docs/features.md`, `docs/standards.md`, `docs/screenshots/`.
- [ ] 18. Validation.
- [ ] 19. PR, merge, tag `v0.28.0` (D15).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                       | why                                                                       | rejected            |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ------------------- |
| D1  | 2026-12-17 | Paste mode's actions are Cancel then Compare, right-aligned under the Changed box; Compare stays the one primary.                                                                                                                                                              | the standards' dialog rule, applied to the one pane outside `DialogShell` |                     |
| D2  | 2026-12-17 | File ▸ "Open Left…", "Open Right…", "Save…", "Share…" in the native and the in-app menu and the palette. Save keeps no ellipsis where it stores without asking (a snippet's Save button, Settings).                                                                            | ellipsis when more input follows                                          |                     |
| D3  | 2026-12-17 | A tool has the name on its tile everywhere: the Tools menu (both), the palette and the dialog title. The menu's group is "Secure & apply", as the panel's. Longer words stay as palette search aliases only, never as a shown label.                                           | one name per act                                                          | renaming tiles      |
| D4  | 2026-12-17 | A context menu's risky item is `--danger-ink` at the normal weight, from one shared class; the tab menu's "Close All" takes it.                                                                                                                                                | the accent stays off labels; #317 D14 measured the ink                    |                     |
| D5  | 2026-12-17 | Home and Keys show the shared "No matches · Clear search"; their own sentences and keys go.                                                                                                                                                                                    | one component for one state                                               |                     |
| D6  | 2026-12-17 | The sidebar's tag list opens after `#` or its button, and closes when the field no longer starts with `#`. A plain word only filters. Amends #121's tag scope.                                                                                                                 | maintainer: "implement all findings"                                      | moving the list     |
| D7  | 2026-12-17 | With one version, History shows its sentence and no diff panes.                                                                                                                                                                                                                | nothing to compare against                                                |                     |
| D8  | 2026-12-17 | A snippet's Save has the same icon and word as a comparison's.                                                                                                                                                                                                                 | one Save                                                                  | removing both icons |
| D9  | 2026-12-17 | Export as image uses the ordinary action row: Close, Save PNG…, Copy image, right-aligned at their own widths.                                                                                                                                                                 | the standards' action row                                                 |                     |
| D10 | 2026-12-17 | A sidebar section header is as tall as its controls (no 52px band) on Diffs and Snippets. Tools has one search field: the second magnifier goes. Keys shows its count as the chip the other panels use. Amends the standards' "every sidebar section header adds `.band-row`". | maintainer: "implement all findings"                                      |                     |
| D11 | 2026-12-17 | Tours uses the pane heading every other pane uses; the rail's group names keep their own style.                                                                                                                                                                                | one heading per level                                                     |                     |
| D12 | 2026-12-17 | The row reads "Delete backups older than", then the two durations; the button says how many it would delete, and "Nothing that old" only when there is none.                                                                                                                   | the label says the act                                                    |                     |
| D13 | 2026-12-17 | The Claude switch reads "Let Claude apps on this computer use Diff Bro", with the confirmation's existing sentence about what they can read as its note. The confirmation stays.                                                                                               | the standards' exception: copy that explains a choice                     | a new paragraph     |
| D14 | 2026-12-17 | Each regex flag chip shows its letter and a word (g global, i ignore case, m multiline, s dot matches newline, u unicode, y sticky); the tooltip names it too. The row wraps; chips keep `--chip-h`.                                                                           | the sheet                                                                 |                     |
| D15 | 2026-12-17 | The release is `v0.28.0`, tagged once the PR is on `main` and its CI is green there.                                                                                                                                                                                           | maintainer: "implement all findings and release"                          |                     |

## Validation

- [ ] `/validate`
- [ ] `npm run check`
- [ ] `make e2e`
- [ ] theme sweep
- [ ] docs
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
