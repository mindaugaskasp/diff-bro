# Design audit: ten findings

|                                         |                            |
| --------------------------------------- | -------------------------- |
| **Status**                              | shipped                    |
| **Progress**                            | 13 / 13 steps              |
| **Branch**                              | `improvement/design-audit` |
| **Started**                             | 2026-12-17                 |
| **Finished**                            | 2026-12-17                 |
| **Bugs found and fixed this iteration** | 2 / 2                      |
| **Token baseline**                      | 2026-12-16T22:55:00Z       |
| **Claude tokens used**                  | 50,118,370                 |

Issue: #314. Review sheet: the 2026-12-17 design audit (ten findings, Before/After from the live
app in dark and light, the proposal in all 20 themes). The maintainer's instruction was "implement
all your suggestions from latest main", so the sheet is the approved design and no canvas was drawn
after it.

## Problem

Friction in the comparison flow, in Settings and in the palette, and two defects.

- The comparison toolbar has six unlabelled icons, Save second of five (last on a snippet tab), and
  Paste mode among the outputs (`toolbarActions.ts`).
- The View menu lists options that cannot apply, each with a sentence of why, and shows a disabled
  box as ticked (`ViewOptionsMenu.vue`).
- A saved diff's countdown sits on the name line and truncates the name; it counts minutes a day
  out (`SavedDiffRow.vue`).
- Save diff: the default name of a pasted comparison is "Left (pasted) ↔ Right (pasted)"; a
  checkbox, a select and a note make one decision; suggested tags are a third tag style
  (`SaveDiffDialog.vue`, `TagChipsField.vue`).
- **Bug.** Keys: "Trusted · 5" overflows its heading into "+ Add" (17px at the default sidebar
  width), and every fingerprint wraps after six groups because two always-on buttons take the
  row's width (`KeysPanel.vue`, `TrustedKeyRow.vue`).
- Settings shows 4 of 12 pages; a group must be unfolded to reach the others (`SettingsNav.vue`).
- **Bug.** Settings ▸ Storage: the folder's buttons are a `.dialog-actions`, which
  `.dialog-body .dialog-actions` gives an opaque ground, and the note under them has a negative top
  margin, so "Changing the folder restarts Diff Bro." is drawn under the row. The pane also has two
  filled buttons and five explanatory sentences (`StorageSettings.vue`).
- Settings ▸ Limits: each label is 800px from its value (`SettingsLimits.vue`).
- The command palette repeats the menu name on every row (`CommandPalette.vue`).
- The sidebar rail is five icons with no words (`SidebarNav.vue`).

## Solution

Each finding as the sheet drew it, built from what exists: `.tag-word`, `RowMeta`, `.state-chip`,
`.btn-square`, the palette's `data-section` header, `SegmentedControl`.

| option                                                        | why not                                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| View menu: keep the disabled rows, move the reason to the tip | The sheet drew them gone and the maintainer asked for the sheet (D2)    |
| Keys: hide row actions with `display: none`                   | Nothing to tab to, and every spec would have to hover first (D8)        |
| Fingerprint: `white-space: nowrap`                            | A narrow sidebar would cut what a reader checks a key against (D8)      |
| Settings nav: keep `open` in the state, ignore it             | Dead state; the page id is all that is left to hold (D9)                |
| Palette: a header `<li>` per menu                             | The keyboard driver indexes rows; the `data-section` label exists (D11) |

## Scope

**In:** the ten findings.

**Out:** the five "seen, not drawn" notes of the sheet (History twice on a snippet tab, "Seal for",
the Behaviour pane's width, the Appearance pane's prose, the Tools grid); "On by default" and
"Off by default" in panes other than Storage; the Trusted keys dialog as a second surface for the
Keys list.

## Design

**Source of truth:** <https://claude.ai/artifact/2b1UDiotiCnf7QAgkM2H8A>, rendered by
`design/render/audit-1217-proposals.render.mjs` against the tree before this branch.
**Approved design:** the same sheet, 2026-12-17, by "implement all your suggestions".

| finding | shows                                                                             |
| ------- | --------------------------------------------------------------------------------- |
| 01      | Toolbar: Present, View, Paste mode · Copy, Capture, Share (worded), Save          |
| 02      | View menu of a text diff: Split view, Ignore whitespace                           |
| 03      | Diff rows: the name on its own line, "XML · 19h left" under it                    |
| 04      | Save diff: tab title as the name, Tags, suggestions as dot and word, one select   |
| 05      | Keys: "Trusted 5", Add and a clipboard icon, one-line fingerprints, hover actions |
| 06      | Settings rail: three quiet headings, twelve pages                                 |
| 07      | Storage: one sentence a section, plain buttons under the path                     |
| 08      | Limits: rows 420px wide                                                           |
| 09      | Palette: the menu once, over its first command                                    |
| 10      | Rail: the open place says its name                                                |

Tokens: `--text-meta` (headings, the count, the expiry), `--font-xs` (headings), `--row-hover` (a
key row and its actions), `--control-h-sm` (a page in the rail), `--chip-h` (a suggestion, a
heading), `.state-chip.soon` / `.expired` (the last stretch of a diff, unchanged).

### Theme verdict — all 20

No new colour and no new pair: every changed surface reuses a class or token the sweep already
holds. Read by eye on the sheet's 20-theme captures; the probes below measure the built result.

| theme    | ground | verdict | note                                                        |
| -------- | ------ | ------- | ----------------------------------------------------------- |
| light    | light  | holds   |                                                             |
| dark     | dark   | holds   |                                                             |
| solar    | light  | holds   | the expiry and headings are `--text-meta`, not `--text-dim` |
| neon     | dark   | holds   | no accent glow added                                        |
| nord     | dark   | holds   |                                                             |
| sepia    | light  | holds   | as solar                                                    |
| dim      | dark   | holds   |                                                             |
| beacon   | dark   | holds   | Add and the clipboard button keep their keyline             |
| meridian | light  | holds   |                                                             |
| linen    | light  | holds   |                                                             |
| bloom    | light  | holds   |                                                             |
| nyan     | dark   | holds   |                                                             |
| matrix   | dark   | holds   |                                                             |
| contrast | light  | holds   | as beacon                                                   |
| volcano  | dark   | holds   | as beacon                                                   |
| amber    | dark   | holds   |                                                             |
| tide     | dark   | holds   |                                                             |
| ember    | dark   | holds   |                                                             |
| graphite | dark   | holds   |                                                             |
| vector   | light  | holds   |                                                             |

## Security rules touched

None. No IPC, no fs, no crypto, no dependency, no external link. The Save dialog still sends
`ttlHours: number | null`; the one-week ceiling (`TTL_OPTIONS`, `MAX_KEEP_HOURS`) is untouched.

## Test plan

- **unit** — at each mirrored path: `ViewOptionsMenu`, `pasteAction`, `ToolbarOverflow`,
  `AppToolbar`, `SavedDiffRow`, `RowMeta`, `SaveDiffDialog`, `TagChipsField`, `KeysPanel`,
  `SettingsNav`, `BackupSettings`, `paletteRows`, `CommandPalette`, `SegmentedControl`,
  `SidebarNav`; the frozen suites that pinned the old shape (`Chrome`, `FontsNavKeys`,
  `RendererShell/SettingsNav`, `AppComposables/SaveDiffTarget`) are moved to the new one.
- **e2e** — `App/Toolbar/viewMenu`, `Modules/Comparison/structure`, `Modules/Spreadsheet/csvGrid`,
  `Modules/Vault/secureSave`, `savedDiff`, `Modules/Backup/sealedBackup`,
  `Modules/Settings/groups`, `appearancePane`, `storagePane` (new), `Modules/Sharing/keysPanel`.
- **red → green** — both bugs, seen failing on the tree before their fix:
  - `keysPanel.spec.ts` "the trusted header keeps clear of its buttons…": heading overflow 17, expected 0.
  - `storagePane.spec.ts` "nothing in the Storage pane is drawn over its text": one line covered;
    "the pane has one filled button": one found in the pane, expected none.
- **seed fixtures** — none: no format and no stored shape changes.

## Docs impact

| surface                  | needed? | what changes                                                                           |
| ------------------------ | ------- | -------------------------------------------------------------------------------------- |
| `README.md`              | no      | names no control this moves                                                            |
| `docs/screenshots/*.png` | yes     | every frame shows the rail or the toolbar; `save-encrypted` shows the dialog           |
| `docs/roadmap.md`        | no      | "Settings ▸ General ▸ Tours" still reads true: the groups are headings                 |
| `docs/brand/roadmap.svg` | no      | nothing moves                                                                          |
| `docs/*.md`              | no      | `standards.md` does not state the icon-only rule D1 narrows; none names these surfaces |

## Delivery

Built on one branch, uncommitted, as #311 was. Whether it ships as one PR or a git-spice stack of
ten is the maintainer's call at commit time.

| #   | slice | branch                     | base   | PR  | status |
| --- | ----- | -------------------------- | ------ | --- | ------ |
| 1   | all   | `improvement/design-audit` | `main` |     | built  |

## Implementation plan

- [x] 1. View menu lists what applies; the structure toggle leads (D2, D3).
- [x] 2. Toolbar: paste mode beside View, outputs then Save, Share worded (D1).
- [x] 3. Diff row: expiry on the meta line, hours above an hour (D4).
- [x] 4. Save diff: tab title, one Keep select, quiet tags field (D5, D6, D7).
- [x] 5. Keys panel: failing e2e, then the header and hover actions (D8).
- [x] 6. Settings rail: flat, the fold state removed (D9).
- [x] 7. Storage pane: failing e2e, then the row, the copy and the heading (D10).
- [x] 8. Limits rows capped at 420px.
- [x] 9. Palette: the menu once (D11).
- [x] 10. Rail: the open place says its name (D12).
- [x] 11. `npm run check`, `make e2e`, theme sweep.
- [x] 12. `docs/screenshots/`.
- [x] 13. Validation, by hand (see below).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                               | why                                                                                 | rejected                   |
| --- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------- |
| D1  | 2026-12-17 | **Narrows** #144 ("every action is its icon; only the primary draws its word"): Share draws its word too. It folds last, as before, and Save never. Paste mode leaves the fold order: it stands in the view group and is pinned.                                       | maintainer: implement all                                                           | every action worded        |
| D2  | 2026-12-17 | **Reverses** decision 9 of `specs/2026-08-05-tools-section` (disable a view toggle, never hide it). A toggle that does not apply is not listed, and the `appToolbar.why.*` copy is gone.                                                                               | maintainer: implement all                                                           | reason in the tooltip      |
| D3  | 2026-12-17 | The structure toggle (Structure, Grid, Diagram) leads the View menu. It is the one that decides which rows follow, so pressing it adds or removes rows below the pointer, never under it. This keeps what decision 9 was protecting.                                   | found while building: hiding rows moved Grid under the pointer in `csvGrid.spec.ts` | the old order              |
| D4  | 2026-12-17 | A diff's lifetime reads "19h left" above an hour, "42m left" under it, "30s left" in the last minute, after the kind on the meta line. In the last fifteen minutes and once expired it is still the `.state-chip`, now on the meta line.                               | the sheet left the last hour undrawn; the warning pair is already held by the sweep | a new warning tone         |
| D5  | 2026-12-17 | A comparison with no custom name is saved under what its tab calls it (`tabTitle`). Paste mode before a compare keeps "Pasted text (time)". An empty comparison offers "Untitled" where it offered "? ↔ ?".                                                            | the tab already has the better name                                                 |                            |
| D6  | 2026-12-17 | The lifetime control is labelled "Keep", with "Until I delete it" first. The sheet drew "Keep for", which does not read with that option. The word "Secure" leaves the dialog. An update of a kept diff opens on "Until I delete it"; of an expiring one, on one hour. | one control for one decision                                                        | "Secure: delete after"     |
| D7  | 2026-12-17 | The tags field says "Tags" and nothing more, and counts from 15 of 20. Suggestions are `.tag-word`. Both hold for Retag diff, which shares the field. The snippet tag popover (`TagChipRow`) is not changed.                                                           | the sheet drew the field, and the field is shared                                   |                            |
| D8  | 2026-12-17 | A trusted key's Rename and Remove are overlaid at the row's top right at `opacity: 0`, shown on hover and on focus within the row. The fingerprint may still wrap in a narrow sidebar. Holds in the Trusted keys dialog too.                                           | keyboard reach, and a fingerprint is never cut                                      | `display: none`; `nowrap`  |
| D9  | 2026-12-17 | **Reverses** the folding groups of Settings. The rail lists every page under three headings; `navAfterGroupClick` and the `open` half of the nav state are deleted, and `navForPage` becomes `pageToShow`.                                                             | maintainer: implement all                                                           |                            |
| D10 | 2026-12-17 | Storage: the folder row is `.folder-actions`, in the pane's flow, Change folder… first and plain. The restart line joins the intro. "survives a reinstall" and "Taken after a save, never on a timer" are gone. A note gets `--space-2` under it in Settings panes.    | the sheet                                                                           |                            |
| D11 | 2026-12-17 | Unfiltered, the palette names each menu once through the row's `data-section`. A typed query ranks flat and each row says its menu as trailing meta, before its keys.                                                                                                  | the sheet named this state and left it undrawn                                      | headers in a filtered list |
| D12 | 2026-12-17 | `SegmentedControl` takes `hasPickedName`; the sidebar rail sets it, and the open segment takes the room of 2.4.                                                                                                                                                        | the sheet                                                                           |                            |

## Validation

- [x] `/validate` was not run as a skill. The diff was read for prose comments and the security
      section above re-read against it; nothing in it touches IPC, fs, crypto or a dependency.
- [x] `npm run check`, in its parts: oxlint, ESLint, `vue-tsc -b` and every guard clean in the
      container (ESLint needs `--max-old-space-size=6144` there). `test:coverage` on the host:
      1115 files, 11779 tests passed, 100% on all four measures. In the container one unrelated test
      fails for memory (`ImageCaptureService.test.ts`, "Array buffer allocation failed"); it passes
      on the host. `npm run build` ran inside `make e2e`.
- [x] `make e2e`: 944 passed, 10 skipped, 12 failed. Ten pinned what this changes and were moved to
      the new behaviour, then passed (112 tests across the touched folders). Two fail only because
      the container runs as root (`exportUnwritable`, `storeUnwritable`, from #312).
- [x] Theme sweep: 6600 measurements across 20 themes, none under floor. The `save-diff-insecure`
      surface became `save-diff-kept`; the settings rail probes follow the flat rail.
- [x] `docs/screenshots/`: all six retaken. `recaptureScreenshots.ts` had stopped after the Save
      dialog, which Escape no longer closes; it now cancels it and waits for the sheet to settle.
- [x] `make local-seed`: not applicable, no format.
- [x] token usage measured.

### Token usage

| category    |         tokens |
| ----------- | -------------: |
| input       |            240 |
| output      |         96,151 |
| cache write |        256,052 |
| cache read  |     49,765,927 |
| **total**   | **50,118,370** |

The window also holds the end of the audit's own session.

**Outcome:** all ten findings built as drawn, with D3 added to keep the pointer still in the View
menu. Found while building: the View button is now disabled in paste mode before a compare, where it
used to open four disabled rows.
