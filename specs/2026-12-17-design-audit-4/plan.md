# Design audit IV: fourteen findings

|                                         |                              |
| --------------------------------------- | ---------------------------- |
| **Status**                              | in-progress                  |
| **Progress**                            | 18 / 19 steps                |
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

- [x] 1. Paste mode: Cancel, then Compare, right-aligned (D1).
- [x] 2. File menu ellipses, both menus (D2).
- [x] 3. One name per tool in menu, palette, tile and dialog (D3).
- [x] 4. One look for a menu's risky item (D4).
- [x] 5. Home and Keys use the shared no-match (D5).
- [x] 6. The tag list opens after # only (D6).
- [x] 7. History with nothing to compare shows no diff (D7).
- [x] 8. Save carries its icon on a snippet (D8).
- [x] 9. Export as image: an ordinary action row (D9).
- [x] 10. Sidebar headers (D10).
- [x] 11. Tours headings (D11).
- [x] 12. Backups prune label (D12).
- [x] 13. Claude pane (D13).
- [x] 14. Regex flags (D14).
- [x] 15. `npm run check`.
- [x] 16. `make e2e` and the theme sweep.
- [x] 17. `docs/features.md`, `docs/standards.md`, `docs/screenshots/`.
- [x] 18. Validation.
- [ ] 19. PR, merge, tag `v0.28.0` (D15).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                                                                                                                                                               | why                                                                                                                                   | rejected                          |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| D1  | 2026-12-17 | Paste mode's actions are Cancel then Compare, right-aligned under the Changed box; Compare stays the one primary.                                                                                                                                                                                                                                                                                                      | the standards' dialog rule, applied to the one pane outside `DialogShell`                                                             |                                   |
| D2  | 2026-12-17 | File ▸ "Open Left…", "Open Right…", "Save…", "Share…" in the native and the in-app menu and the palette. Save keeps no ellipsis where it stores without asking (a snippet's Save button, Settings).                                                                                                                                                                                                                    | ellipsis when more input follows                                                                                                      |                                   |
| D3  | 2026-12-17 | A tool has the name on its tile everywhere: the Tools menu (both), the palette and the dialog title. The menu's group is "Secure & apply", as the panel's. Longer words stay as palette search aliases only, never as a shown label.                                                                                                                                                                                   | one name per act                                                                                                                      | renaming tiles                    |
| D4  | 2026-12-17 | A context menu's risky item is `--danger-ink` at the normal weight, from one shared class; the tab menu's "Close All" takes it.                                                                                                                                                                                                                                                                                        | the accent stays off labels; #317 D14 measured the ink                                                                                |                                   |
| D5  | 2026-12-17 | Home and Keys show the shared "No matches · Clear search"; their own sentences and keys go.                                                                                                                                                                                                                                                                                                                            | one component for one state                                                                                                           |                                   |
| D6  | 2026-12-17 | The sidebar's tag list opens after `#` or its button, and closes when the field no longer starts with `#`. A plain word only filters. Amends #121's tag scope.                                                                                                                                                                                                                                                         | maintainer: "implement all findings"                                                                                                  | moving the list                   |
| D7  | 2026-12-17 | With one version, History shows its sentence and no diff panes.                                                                                                                                                                                                                                                                                                                                                        | nothing to compare against                                                                                                            |                                   |
| D8  | 2026-12-17 | A snippet's Save has the same icon and word as a comparison's.                                                                                                                                                                                                                                                                                                                                                         | one Save                                                                                                                              | removing both icons               |
| D9  | 2026-12-17 | Export as image uses the ordinary action row: Close, Save PNG…, Copy image, right-aligned at their own widths.                                                                                                                                                                                                                                                                                                         | the standards' action row                                                                                                             |                                   |
| D10 | 2026-12-17 | A sidebar section header is as tall as its controls (no 52px band) on Diffs and Snippets. Tools has one search field: the second magnifier goes. Keys shows its count as the chip the other panels use. Amends the standards' "every sidebar section header adds `.band-row`".                                                                                                                                         | maintainer: "implement all findings"                                                                                                  |                                   |
| D11 | 2026-12-17 | Tours uses the pane heading every other pane uses; the rail's group names keep their own style.                                                                                                                                                                                                                                                                                                                        | one heading per level                                                                                                                 |                                   |
| D12 | 2026-12-17 | The row reads "Delete backups older than", then the two durations; the button says how many it would delete, and "Nothing that old" only when there is none.                                                                                                                                                                                                                                                           | the label says the act                                                                                                                |                                   |
| D13 | 2026-12-17 | The Claude switch reads "Let Claude apps on this computer use Diff Bro", with the confirmation's existing sentence about what they can read as its note. The confirmation stays.                                                                                                                                                                                                                                       | the standards' exception: copy that explains a choice                                                                                 | a new paragraph                   |
| D14 | 2026-12-17 | Each regex flag chip shows its letter and a word (g global, i ignore case, m multiline, s dot matches newline, u unicode, y sticky); the tooltip names it too. The row wraps; chips keep `--chip-h`.                                                                                                                                                                                                                   | the sheet                                                                                                                             |                                   |
| D15 | 2026-12-17 | The release is `v0.28.0`, tagged once the PR is on `main` and its CI is green there.                                                                                                                                                                                                                                                                                                                                   | maintainer: "implement all findings and release"                                                                                      |                                   |
| D16 | 2026-12-17 | Tool names: the old long names stay as search aliases only (`tools.alias.*`, matched in the palette and Quick Look, never drawn). The in-app Tools menu is built from the tool registry; the menu's group is "Secure & Apply" because menu labels are Title Case. "Encrypt / Decrypt" is "Encrypt" in the menu, as on its tile.                                                                                        | each follows from D3 as built                                                                                                         |                                   |
| D17 | 2026-12-17 | Export as image's buttons had been held to one shared width by an e2e test; D9 replaces that, and the test went with it.                                                                                                                                                                                                                                                                                               | the sheet                                                                                                                             | equal widths                      |
| D18 | 2026-12-17 | With the Tools panel's second search button gone, the palette's tools-only view has no entry point. Its code and tests are left in place; removing or re-homing it is a follow-up. A blur does not close a `#` tag list (clicking its scrollbar would close it). "Mine / Received" drop to the small control height so the Diffs header matches the others. The shared no-match also shows in the Trusted keys dialog. | found while building                                                                                                                  |                                   |
| D19 | 2026-12-17 | Tours' "New in {version}" is an `h4` too. A regex chip's off ink is `--text-meta` (`--text-dim` missed 4.5 at 11px on sepia and solar); two entries left the theme-pair baseline. The Claude note shows from the start and reuses the confirmation's sentence word for word. With one version, a secret snippet's History has no mask or Show button. History reselects when a second version first appears.           | each follows from its finding as built                                                                                                |                                   |
| D20 | 2026-12-17 | A snippet's head is `--doc-head` 69px, two fifths taller than before, and its title is `--font-xl` 16px. It no longer ends on the sidebar search band's line; the standards' alignment and type rules say so.                                                                                                                                                                                                          | maintainer, same day: "snippet heading I think is too small compared to the whole snippet input, can you make it 40 bigger in height" | a taller band with the 13px title |

## Validation

- [x] `/validate` was not run as a skill. Each build agent swept its diff for prose comments; no
      security rule is touched.
- [x] `npm run check` on the host (Node 24): exit 0, 100% on all four measures; the build ran.
- [x] `make e2e` in the container: 1020 passed, 10 skipped, 4 failed. Two fail only because the
      container runs as root (`exportUnwritable`, `storeUnwritable`). One still opened the Regex
      tool by its old menu name; one held the export dialog's buttons to one width, which D9
      replaces (D17). Both fixed: 24 of 24 pass in those files. After D20 the Snippets,
      Presentation, Sidebar and Shared specs ran again: 272 passed, the root one aside.
- [x] Red → green: the head's three assertions failed on the build before D20, then passed.
- [x] Theme sweep: 7040 measurements across 20 themes, none under floor, with new probes for the
      tab menu's Close All, the regex flags and the Claude note. Run on the build before D20,
      which changes no colour.
- [x] `docs/features.md`, `docs/standards.md`, `docs/security.md`; `docs/screenshots/` retaken.
- [x] `make local-seed`: not applicable, no format.
- [ ] token usage measured

Not proven: the look of the shorter sidebar headers and the regex chips in each of the 20 themes
was measured by the sweep, not looked at. The palette's tools-only view is unreachable (D18).

### Token usage

| category    | tokens |
| ----------- | -----: |
| input       |        |
| output      |        |
| cache write |        |
| cache read  |        |
| **total**   |        |

**Outcome:**
