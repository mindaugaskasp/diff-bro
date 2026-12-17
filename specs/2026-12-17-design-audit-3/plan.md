# Design audit III: twelve findings

|                                         |                              |
| --------------------------------------- | ---------------------------- |
| **Status**                              | in-progress                  |
| **Progress**                            | 16 / 17 steps                |
| **Branch**                              | `improvement/design-audit-3` |
| **Started**                             | 2026-12-17                   |
| **Finished**                            |                              |
| **Bugs found and fixed this iteration** | 4 / 4                        |
| **Token baseline**                      | 2026-12-17T10:39:52Z         |
| **Claude tokens used**                  |                              |

Issue: #319. Review sheet: the third 2026-12-17 design audit (twelve findings, Before/After from the
live app in dark and light, each After in all 20 themes). The maintainer's instruction was
"implement all, except 06 - changes should persist only after clicking save, otherwise if esc/close
it should be discarded", so the sheet is the approved design, as in #317, and no canvas was drawn
after it. The open details were settled in Decisions below instead of by grilling; each is the
maintainer's to overturn.

## Problem

- Share: a person without an address reads "No emai"; the label is clipped at the row's edge.
- The structure view draws its pane names 5px above a pane that clips its overflow.
- Home's "Search everything" matches the name only (`isHomeMatch(tile.name, query)`).
- A tab shrinks to 72px, which leaves one or two letters and a clipped ellipsis.
- The JSON tool shows its result twice, in a strip each, and its controls appear only after typing.
- Settings ignores Escape, and Close asks about edits it has already applied on screen.
- Twenty-one theme tiles push Language, Font and Zoom below the fold of Appearance.
- Home draws a pinned diff or snippet as a tile that cuts its name, and lists it again under Recent.
- A row's tags are cut mid-word when the kind is long.
- Settings ▸ Network keeps three disabled controls under an off switch.
- Settings ▸ Email is titled "New message" and explains its placeholders in a warning callout.
- The snippet ⋯ menu is sentence case and repeats the toolbar's History.

## Solution

Each finding as the sheet drew it, except 06 (D1), from what exists: `.row-2`, `.tag-word`,
`SegmentedControl`, `.tool-box`, `.setting-note`, `.ctx-item`, the draft session.

| option                                 | why not                                                |
| -------------------------------------- | ------------------------------------------------------ |
| 06 as drawn: store each change as made | maintainer: changes persist only on Save               |
| 06: Escape asks, as Close does today   | maintainer: Escape and Close discard                   |
| 04: only drop the icon, keep 72px      | rendered: still "Fe…", "R…"                            |
| 09: +N by width alone                  | rendered: "+2" and no tag; the age column is the cause |
| 08: two-line tile names                | #144 Q7 holds tiles to one line and one height         |

## Scope

**In:** findings 01–05 and 07–12 as drawn; 06 as D1.

**Out:** the nine "seen, not drawn" notes of the sheet. Searching snippet text from Home.

## Design

**Source of truth:** <https://claude.ai/artifact/Vaz5DP4bDscEKVkgjwn7Ea>, rendered by
`design/render/audit-1217c-proposals.render.mjs` against `79cd96bd`.
**Approved design:** the same sheet, 2026-12-17, by "implement all, except 06".

| finding | shows                                                          |
| ------- | -------------------------------------------------------------- |
| 01      | Share: "No email" whole; name and address share the row        |
| 02      | Structure view: both pane names inside the pane                |
| 03      | Home search "json": rows matched by kind and tag               |
| 04      | Tab strip: squeezed tabs without icon, seven or eight letters  |
| 05      | JSON tool: one result box, Text / Tree                         |
| 06      | not as drawn: see D1                                           |
| 07      | Appearance: three rows of tiles, Language and Editor on screen |
| 08      | Home: pinned items as rows, once                               |
| 09      | Home row: age beside the name, "example +1"                    |
| 10      | Network, off: the switch and one sentence                      |
| 11      | Email: titled Email, hint under Subject                        |
| 12      | Snippet ⋯ menu: Title Case, no toolbar clock                   |

Tokens: `--text-meta`, `--font-sm`, `--font-xs`, `--row-hover`, `--field-face`,
`--tile-edge`, `--space-1`…`--space-3`. No new colour and no new token.

### Theme verdict — all 20

No new colour pair: every changed surface re-arranges text and faces that already sit together.
Read by eye on the sheet's 18-theme strips; the sweep measures the built result (step 14).

| theme    | ground | verdict | note                                   |
| -------- | ------ | ------- | -------------------------------------- |
| light    | light  | holds   |                                        |
| dark     | dark   | holds   |                                        |
| solar    | light  | holds   | "+N" and the hint are `--text-meta`    |
| neon     | dark   | holds   | no accent glow added                   |
| nord     | dark   | holds   |                                        |
| sepia    | light  | holds   | as solar                               |
| dim      | dark   | holds   |                                        |
| beacon   | dark   | holds   | compact theme tiles keep their keyline |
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

None. Renderer-only layout, copy and matching. No channel, fs call, dependency or external link.
06 changes when a draft is dropped, not what reaches disk: Save still writes the same settings.

## Test plan

- **unit** — at each mirrored path, for every file a finding touches or adds; new logic (home
  matching, tag fitting, the result switch, the draft's discard) lives in a composable or pure
  function with its own test. Frozen suites that pinned the old shape move to the new one.
- **e2e** — `Modules/Sharing` (the "No email" box inside its row), `Modules/Comparison` (pane
  names inside the structure pane), `App/Home` (search by tag and kind, pins once, tags whole),
  `Modules/Tabs` (floor and icon), `Modules/TextTools` (JSON switch, no layout shift on typing),
  `Modules/Settings` (Escape and Close discard, Save keeps; appearance without scroll to
  Language; network off; email title), `Modules/Snippets` (menu labels, no toolbar History);
  `Shared/Ui/Dialog/layout` and `TextTools/dialogFill` stay green.
- **red → green** — 01 and 02 are bugs: their e2e is seen failing on `main`'s build first.
- **seed fixtures** — none: no format and no stored shape changes.

## Docs impact

| surface                  | needed? | what changes                                                                          |
| ------------------------ | ------- | ------------------------------------------------------------------------------------- |
| `README.md`              | check   | only if it names a moved control                                                      |
| `docs/screenshots/*.png` | yes     | frames with Home, the tab strip, Settings, the JSON tool                              |
| `docs/roadmap.md`        | no      | no track moves                                                                        |
| `docs/brand/roadmap.svg` | no      | nothing moves                                                                         |
| `docs/*.md`              | yes     | `features.md` (Home search, Settings discard); `standards.md` (pinned items are rows) |

## Delivery

One branch and one PR, as #314 and #317 were: the findings share `en.json` and the theme sweep.
Released as one tag once merged (D13).

| #   | slice | branch                       | base   | PR  | status |
| --- | ----- | ---------------------------- | ------ | --- | ------ |
| 1   | all   | `improvement/design-audit-3` | `main` |     |        |

## Implementation plan

- [x] 1. Share: "No email" and the address fit their row (D2). Failing e2e first.
- [x] 2. Structure view: pane names inside the pane (D3). Failing e2e first.
- [x] 3. Home search matches kind and tags (D4).
- [x] 4. Tabs: 104px floor, a squeezed tab drops its icon (D5).
- [x] 5. JSON tool: Text / Tree, controls from the start (D6).
- [x] 6. Settings: Escape and Close discard; Save keeps (D1).
- [x] 7. Appearance: compact theme tiles, shorter rotation copy (D7).
- [x] 8. Home: pinned diffs and snippets are rows, listed once (D8).
- [x] 9. Rows: age beside the name on Home; tags fit or become +N (D9).
- [x] 10. Network: an off switch is alone (D10).
- [x] 11. Email: title and hint (D11).
- [x] 12. Snippet ⋯ menu casing; History once (D12).
- [x] 13. `npm run check`.
- [x] 14. `make e2e` and the theme sweep, with a probe for each changed surface.
- [x] 15. `docs/features.md`, `docs/standards.md`, `docs/screenshots/`.
- [x] 16. Validation.
- [ ] 17. PR, merge, tag `v0.27.0` (D13).

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | why                                                                                                          | rejected                                      |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| D1  | 2026-12-17 | Settings keeps Save. An edit still shows at once, and reaches disk only on Save. Escape, Close, the X and the backdrop all drop unsaved edits without asking and put the screen back as it was; the unsaved-changes dialog goes. Starting a tour from Settings drops them the same way.                                                                                                                                                                                          | maintainer: "changes should persist only after clicking save, otherwise if esc/close it should be discarded" | storing each change as made; asking on Escape |
| D2  | 2026-12-17 | In the Share lists "No email" never shrinks or clips. Name and address share the row; the address takes at most 40% and each ends in an ellipsis.                                                                                                                                                                                                                                                                                                                                | the sheet                                                                                                    |                                               |
| D3  | 2026-12-17 | The structure view's pane names sit inside the pane, at the offset the text view uses.                                                                                                                                                                                                                                                                                                                                                                                           | the sheet                                                                                                    | a row of their own                            |
| D4  | 2026-12-17 | Home search matches, case-insensitively, a row's name, its kind words as shown (kind and format) and its tags. A pinned tool matches by name. Snippet text is not searched.                                                                                                                                                                                                                                                                                                      | the sheet                                                                                                    | full-text search                              |
| D5  | 2026-12-17 | An inactive tab stops shrinking at 104px and hides its type icon while it is narrower than its name needs. The open tab keeps its icon and whole name. Amends #317 D4's 72px.                                                                                                                                                                                                                                                                                                    | rendered: 72px without the icon still reads "Fe…"                                                            | icon-only change                              |
| D6  | 2026-12-17 | The JSON tool has one result box with a Text / Tree switch (Text first), in the dialog and in Quick Look. Pretty, Minify, Sort keys, the filter and the result box are there before any text; nothing moves when typing starts.                                                                                                                                                                                                                                                  | the sheet; dialogs never resize                                                                              | two boxes                                     |
| D7  | 2026-12-17 | Theme tiles are a 22px specimen strip over the name, nine to a row in the huge dialog, fewer as it narrows. System leads the light group, labelled "System and light". The rotation reads "Use a random theme each day" / "Changes at midnight."                                                                                                                                                                                                                                 | the sheet                                                                                                    | a list                                        |
| D8  | 2026-12-17 | On Home a pinned diff or snippet is a row under Pinned and is left out of Recent. A pinned tool stays a tile, under the rows. Reverses #144 Q7 for saved items.                                                                                                                                                                                                                                                                                                                  | the sheet                                                                                                    | two-line tiles                                |
| D9  | 2026-12-17 | On Home the age sits at the right of the name line, so the second line has the row's width. In every row, a tag that does not fit whole is dropped and counted in "+N", by measured width, on top of the three-tag rule.                                                                                                                                                                                                                                                         | rendered: by width alone the row read "+2"                                                                   | cutting the kind                              |
| D10 | 2026-12-17 | With "Share on this network" off, the pane shows that switch and its sentence. The other two switches and the name appear once it is on.                                                                                                                                                                                                                                                                                                                                         | #317 D10                                                                                                     | disabled controls                             |
| D11 | 2026-12-17 | The Email pane is titled "Email". "{name} and {expires} are filled in from the diff." is a `.setting-note` under Subject; the callout and its second sentence go.                                                                                                                                                                                                                                                                                                                | #317 D11; the Email dialog already says how mail is sent                                                     |                                               |
| D12 | 2026-12-17 | The snippet ⋯ menu reads "Copy as File" and "Export as File…". History is in that menu only; the toolbar's clock button goes.                                                                                                                                                                                                                                                                                                                                                    | menu items are Title Case                                                                                    | keeping both                                  |
| D13 | 2026-12-17 | The release is `v0.27.0`, tagged once the PR is on `main`.                                                                                                                                                                                                                                                                                                                                                                                                                       | maintainer: "when done release as new tag"                                                                   |                                               |
| D14 | 2026-12-17 | Escape pressed while a `.popover` is open inside the top dialog is left to the popover; the dialog hears the next one (`useModalLayer`).                                                                                                                                                                                                                                                                                                                                         | the sweep: with the program menu open in Settings, one Escape closed the menu and Settings, dropping edits   | a flag per dialog                             |
| D15 | 2026-12-17 | Escape while a Quick look-up shortcut is being captured ends the capture, not Settings. A backdrop click still does not close Settings: it never did, and a stray click would drop edits. Corrects D1's "and the backdrop".                                                                                                                                                                                                                                                      | found while building                                                                                         |                                               |
| D16 | 2026-12-17 | A cancelled pairing's note reads "LAN pairing request cancelled from {name}."                                                                                                                                                                                                                                                                                                                                                                                                    | maintainer, same day: "They cancelled request" is weirdly worded                                             |                                               |
| D17 | 2026-12-17 | JSON tool: the error shows inside the result box, in `--danger-ink` (`--danger-border` missed 4.5 there on eleven themes); Copy is disabled while there is nothing to copy; the match count sits after the switch. Tabs: "squeezed" is a wrap rule in CSS, so the icon is clipped rather than removed. Home: search matches each word on its own; six pins, rows first; pinned items leave Recent before its limit of eight. Quick Look has its own tag markup and is unchanged. | each follows from its finding as built                                                                       |                                               |

## Validation

- [x] `/validate` was not run as a skill. Each build agent swept its diff for prose comments; no
      security rule is touched.
- [x] `npm run check` on the host (Node 24): exit 0, 100% on all four measures; the build ran.
- [x] `make e2e` in the container: 1006 passed, 10 skipped, 4 failed. Two fail only because the
      container runs as root (`exportUnwritable`, `storeUnwritable`). Two were new Home specs with
      wrong setups (pasted JSON is saved as Plain text; the Snippets panel shows no row tags); fixed,
      4 of 4 pass. After D14 the Shared, Settings, Runner, Home, Toolbar and Comparison specs ran
      again: 317 passed.
- [x] Red → green: the Share and structure-view specs failed 4 of 4 against `main`'s two
      stylesheets, then passed.
- [x] Theme sweep: 6900 measurements across 20 themes, none under floor. It found D14.
- [x] `docs/features.md`, `docs/standards.md` (pinned items are rows); `docs/screenshots/` retaken.
- [x] `make local-seed`: not applicable, no format.
- [ ] token usage measured

Not proven: no new sweep probe was added for the pinned rows, "+N" or the Text / Tree switch; they
reuse classes the sweep already measures. Escape with a native select open in Settings was not
tried. A captured Quick look-up shortcut is registered at once and a discard does not unregister it
(as before this change).

### Token usage

| category    | tokens |
| ----------- | -----: |
| input       |        |
| output      |        |
| cache write |        |
| cache read  |        |
| **total**   |        |

**Outcome:**
