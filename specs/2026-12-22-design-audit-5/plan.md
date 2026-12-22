# Design audit V: twenty-four findings, all drawn

|                                         |                              |
| --------------------------------------- | ---------------------------- |
| **Status**                              | in-progress                  |
| **Progress**                            | 28 / 29 steps                |
| **Branch**                              | `improvement/design-audit-5` |
| **Started**                             | 2026-12-22                   |
| **Finished**                            |                              |
| **Bugs found and fixed this iteration** | 0 / 1                        |
| **Token baseline**                      | 2026-12-22T09:10:00Z         |
| **Claude tokens used**                  |                              |

Issue: #325. Review sheet: the fifth design audit (twenty-four findings; every one a marked Before
and an After from the live app, in dark and light and the other 18 themes; no text-only list). The
maintainer reviewed it by comments on the sheet, settled the three A-or-B findings and three
corrections there, and then said "proceed", so the sheet at version 6 is the approved design, as in
#317, #319 and #321, and no canvas was drawn after it. The remaining details are settled in
Decisions below instead of by grilling; each is the maintainer's to overturn.

## Problem

The twenty-four findings of the sheet: the notes audits III and IV listed without a picture, the
surfaces audit IV could not capture, and what was left over from building them.

## Solution

Each finding as the sheet drew it, with the choices made on it (D1–D6).

| option                                      | why not                                           |
| ------------------------------------------- | ------------------------------------------------- |
| 03 A: the hint says a name is needed        | maintainer chose B, with the message in red       |
| 13 A: remove the tools-only palette view    | maintainer: "give it an entry as suggested"       |
| 20 B: everything says Favorites             | maintainer: "Go with Pinned instead of Favorites" |
| 07: draw the stepper without a current mark | a position nobody can see is no stepping          |

## Scope

**In:** the twenty-four findings.

**Out:** an image diff (there is none to audit). The toolbar overflow menu (unreachable at
supported window sizes).

## Design

**Source of truth:** <https://claude.ai/artifact/Bx34Vag3pAf91thEyzzg7g> (version 6), rendered by
`design/render/audit-1217e-proposals.render.mjs` against `c6dfc456`.
**Approved design:** the same sheet, 2026-12-22, by "proceed".

| finding | shows                                                                                |
| ------- | ------------------------------------------------------------------------------------ |
| 01      | Settings: the button beside Save says Close, and it discards                         |
| 02      | “Reveal” and “Show in Folder” name the same act                                      |
| 03      | Share my public key opens with three dead buttons and no reason                      |
| 04      | Security ▸ Trusted Keys is a submenu with one item                                   |
| 05      | Your key has a picture; the keys you trust are told apart by hex                     |
| 06      | A key row has no menu, and its × means “stop trusting”                               |
| 07      | “Change 1 of 3” exists in the text view only                                         |
| 08      | View menu: two “Toggle” items and a shortcut that is not shown                       |
| 09      | Paste mode: “Load file…” is a blue text link                                         |
| 10      | Tool options: three casings, three placeholder styles, blue captions, ragged columns |
| 11      | A setting that explains itself in brackets                                           |
| 12      | Quick look-up: an unlabelled field and an unexplained checkbox                       |
| 13      | The tools-only palette has no way in                                                 |
| 14      | “…you allow below”, with nothing below                                               |
| 15      | An expired diff flashes the export dialog before saying it expired                   |
| 16      | A warning pushes the size line up from where “Taking the picture…” stood             |
| 17      | Merge view: two Save buttons, four dead ones, six takes in a row, and “Ours”         |
| 18      | A notification grows when the pointer crosses it                                     |
| 19      | The tour’s first card uses underlined links; the rest use buttons                    |
| 20      | Starred items are “Pinned” on Home and “Favorites” everywhere else                   |
| 21      | A received diff’s sender is cut to make room for its tags                            |
| 22      | Open a received diff and it stops saying who sent it                                 |
| 23      | Rename, recolour, export or delete a tag: only by right-click, and Rename overflows  |
| 24      | Quick Look’s Save has a tick where the app’s Save has a disk                         |

Tokens: `--danger-ink`, `--danger-border`, `--text-meta`, `--font-sm`, `--font-xs`, `--chip-h`,
`--control-h-sm`, `--btn-face-hover`, `--space-1`…`--space-3`. No new colour and no new token.

### Theme verdict — all 20

Two pairs are new: "Add a name first" in `--danger-ink` on the dialog's `--bg-raised` (the pair
#317 D14 measured, worst 5.79 on sepia) and "Remove…" in the key row menu (the same pair). Read by
eye on the sheet's strips, of which few were opened; the sweep measures the built result.

| theme    | ground | verdict | note                                            |
| -------- | ------ | ------- | ----------------------------------------------- |
| light    | light  | holds   |                                                 |
| dark     | dark   | holds   |                                                 |
| solar    | light  | holds   | notes and captions in `--text-meta`             |
| neon     | dark   | holds   | no accent label left                            |
| nord     | dark   | holds   |                                                 |
| sepia    | light  | holds   | as solar                                        |
| dim      | dark   | holds   |                                                 |
| beacon   | dark   | holds   | new buttons and the row menu keep their keyline |
| meridian | light  | holds   |                                                 |
| linen    | light  | holds   |                                                 |
| bloom    | light  | holds   |                                                 |
| nyan     | dark   | holds   |                                                 |
| matrix   | dark   | holds   | key pictures keep their own hue                 |
| contrast | light  | holds   | as beacon                                       |
| volcano  | dark   | holds   | as beacon                                       |
| amber    | dark   | holds   |                                                 |
| tide     | dark   | holds   |                                                 |
| ember    | dark   | holds   |                                                 |
| graphite | dark   | holds   |                                                 |
| vector   | light  | holds   |                                                 |

## Security rules touched

Rule 7, by naming only: "Reveal" becomes "Show in folder" on buttons that still call the same
main-computed paths. Rule 4 is not touched: a key's picture is drawn from its public fingerprint,
which the renderer already shows; Copy Fingerprint copies that same public text through
`window.api.copyText`. Rule 1's Claude wording: the off-state note changes its first sentence
only; "Your Claude app sends what it reads to Anthropic." stays word for word. No channel, fs
call, dependency or external link.

## Test plan

- **unit** — at each mirrored path for every file touched; new logic (stepping through grid cells
  and diagram nodes, the key row menu's entries, the received band) in a composable or `Domain/`
  with its own test. `tests/menuMap.fixture.ts` and the command characterisation suite move with
  04, 08, 13 and 20.
- **e2e** — one measured or behavioural assertion per finding, in the folder of what it asserts.
- **red → green** — 23's overflow is a bug: its e2e (the button's right edge inside the popover)
  is seen failing first. Each other behaviour test is still seen failing first.
- **seed fixtures** — none.

## Docs impact

| surface                  | needed? | what changes                                                                                                                                                                        |
| ------------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`              | check   | only if it names a renamed control                                                                                                                                                  |
| `docs/screenshots/*.png` | yes     | frames with the sidebar, Settings or the status band                                                                                                                                |
| `docs/roadmap.md`        | no      |                                                                                                                                                                                     |
| `docs/brand/roadmap.svg` | no      |                                                                                                                                                                                     |
| `docs/*.md`              | yes     | `features.md` (Pinned, stepping, key menu, Search Tools…); `standards.md` (Reveal → Show in folder in rule 7's prose; the label vocabulary); `glossary.md` if "Favorites" is a term |

## Delivery

One branch and one PR, as the earlier audits. A release waits for the maintainer's word (D8).

| #   | slice | branch                       | base   | PR  | status |
| --- | ----- | ---------------------------- | ------ | --- | ------ |
| 1   | all   | `improvement/design-audit-5` | `main` |     |        |

## Implementation plan

- [x] 1. Settings: the button beside Save says Close, and it discards (finding 01).
- [x] 2. “Reveal” and “Show in Folder” name the same act (finding 02).
- [x] 3. Share my public key opens with three dead buttons and no reason (finding 03).
- [x] 4. Security ▸ Trusted Keys is a submenu with one item (finding 04).
- [x] 5. Your key has a picture; the keys you trust are told apart by hex (finding 05).
- [x] 6. A key row has no menu, and its × means “stop trusting” (finding 06).
- [x] 7. “Change 1 of 3” exists in the text view only (finding 07).
- [x] 8. View menu: two “Toggle” items and a shortcut that is not shown (finding 08).
- [x] 9. Paste mode: “Load file…” is a blue text link (finding 09).
- [x] 10. Tool options: three casings, three placeholder styles, blue captions, ragged columns (finding 10).
- [x] 11. A setting that explains itself in brackets (finding 11).
- [x] 12. Quick look-up: an unlabelled field and an unexplained checkbox (finding 12).
- [x] 13. The tools-only palette has no way in (finding 13).
- [x] 14. “…you allow below”, with nothing below (finding 14).
- [x] 15. An expired diff flashes the export dialog before saying it expired (finding 15).
- [x] 16. A warning pushes the size line up from where “Taking the picture…” stood (finding 16).
- [x] 17. Merge view: two Save buttons, four dead ones, six takes in a row, and “Ours” (finding 17).
- [x] 18. A notification grows when the pointer crosses it (finding 18).
- [x] 19. The tour’s first card uses underlined links; the rest use buttons (finding 19).
- [x] 20. Starred items are “Pinned” on Home and “Favorites” everywhere else (finding 20).
- [x] 21. A received diff’s sender is cut to make room for its tags (finding 21).
- [x] 22. Open a received diff and it stops saying who sent it (finding 22).
- [x] 23. Rename, recolour, export or delete a tag: only by right-click, and Rename overflows (finding 23).
- [x] 24. Quick Look’s Save has a tick where the app’s Save has a disk (finding 24).
- [x] 25. `npm run check`.
- [x] 26. `make e2e` and the theme sweep.
- [x] 27. `docs/features.md`, `docs/standards.md`, `docs/screenshots/`.
- [x] 28. Validation.
- [ ] 29. PR; merge and tag on the maintainer's word (D8).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                                                                                              | why                                                                                    | rejected          |
| --- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------- |
| D1  | 2026-12-17 | 03: the Share-my-key buttons are live; pressed with no name they put "Add a name first" under the field in `--danger-ink`, with the field's border in `--danger-border`. The dialog's order is the panel's: Email, Copy, Export…. Nothing in the dialog changes size.                                                                                 | maintainer, on the sheet: "go with this … consider maybe making text color red"        | A, a neutral hint |
| D2  | 2026-12-17 | 13: the tools-only palette stays and the Tools menu (native and in-app) opens with "Search Tools…" above its groups; no shortcut.                                                                                                                                                                                                                     | maintainer, on the sheet: "give it an entry as suggested"                              | removing the view |
| D3  | 2026-12-17 | 20: starred items are "Pinned" everywhere: the panels' group heading, the row menu's Pin / Unpin, tooltips and aria labels. The star stays as the mark.                                                                                                                                                                                               | maintainer, on the sheet: "Go with Pinned instead of Favorites"                        | Favorites         |
| D4  | 2026-12-17 | 17: the merge view says "Yours" and "All yours" in its bar and on the left pane's heading. The middle pane's note becomes "edit here", so "yours" is not said twice.                                                                                                                                                                                  | maintainer, on the sheet: "Ours should be instead named Yours"; the note is my wording | "Ours"            |
| D5  | 2026-12-17 | 10: the Lines tool's two rows of fields share one grid: Find over Prefix, Replace with over Suffix, the Text / Word / Regex switch over Join with, the checkboxes in one column.                                                                                                                                                                      | maintainer, on the sheet: "inputs should be aligned"                                   |                   |
| D6  | 2026-12-17 | 23: the Manage tag popover is as wide as its actions (Rename overflowed it by 30px, measured at 1× and 2×). A bug: failing e2e first.                                                                                                                                                                                                                 | maintainer, on the sheet: "button out of bounds"                                       | wrapping the row  |
| D7  | 2026-12-22 | 07: the stepper appears in the grid, diagram and structure views, bound to the same F7 / Shift+F7, and each view marks the current change (a ring on the cell, node or row) and scrolls it into view. Widens #317 D1. 18 extends "nothing shifts while the user interacts" to the bell's cards. 05's pictures come from the app's own `KeyIdenticon`. | the sheet; a stepper needs a visible position                                          |                   |
| D8  | 2026-12-22 | No tag until the maintainer says so.                                                                                                                                                                                                                                                                                                                  | "proceed" answered which findings to build, not a release                              |                   |
| D9  | 2026-12-22 | 22: a shared diff opened straight from its import is opened as the saved entry it became (`sharingDesk.restore` goes through the tabs store), so its tab carries the entry's name and its band names the sender. Found by the roundtrip e2e.                                                                                                          |
| D10 | 2026-12-22 | 07, as built: the grid steps by changed cell (an added or removed row is one step) on the sheet shown, and the band's Cells count now counts cells, not changed rows, so the two agree (maintainer, 2026-12-22); a cell whose value and formula both changed is one step. A diagram also steps its changed edges.                                     |
| D11 | 2026-12-22 | 08: the native View labels need the renderer's state, so one channel was added, `app:noteMenuView` (two booleans, validated in main). 15: a known expiry is refused before the dialog opens; a decrypt failure can still show it for a frame.                                                                                                         |

## Validation

- [ ] `/validate`
- [x] `npm run check`: exit 0, 100% coverage
- [x] `make e2e`: 1070 passed, 10 skipped, 3 failed (2 known root-in-container; `bellCards` fixed, 3/3 on repeat)
- [x] theme sweep: 7420 measurements across 20 themes
- [x] docs: `features.md`, `standards.md`, `glossary.md`, `security.md`, six screenshots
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
