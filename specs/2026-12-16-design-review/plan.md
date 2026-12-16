# Design review: sixteen findings and the notes beside them

Review sheet: the 2026-12-16 design review (sixteen findings, light and dark
Before/After from the live app, per-theme notes). The maintainer asked for every
finding to be built, the four that reverse a recorded decision included.

## Problem

The accent is spent on state, not on the one primary. One library item is
described three ways (Home, the panels, Quick Look). Structure and prose crowd
the content: one-item tag nests, instruction paragraphs in one-field dialogs,
errors before anything was attempted. Fixed sizes ignore their content: a 529px
Settings pane, wrapping fingerprints, a wrapping action row, 12px toolbar glyphs.
With the network on (the default) and nobody online, Share is a dead end.

## Solution

Each finding as the sheet drew it, built from the existing design system (`.tile`,
`.glyph-well`, `.tag-word`, `RowMeta`, `.btn-icon`, `DialogShell`), and a theme
sweep probe for every surface whose colours change.

## Progress

| #   | finding                                                        | status             |
| --- | -------------------------------------------------------------- | ------------------ |
| 1   | Neutral selected segment in the shared `SegmentedControl`      | done               |
| 2   | Form controls inherit the app font in the reset                | done               |
| 3   | Start screen hides the comparison-only toolbar groups          | done               |
| 4   | A new snippet shows no error until a save attempt              | done               |
| 5   | Fingerprints in groups of four, one formatter                  | done               |
| 6   | Error dialog: Copy on the message, three actions, one line     | done               |
| 7   | One class for a setting's note                                 | done               |
| 8   | Share key: Copy / Email / Export…, "Name", no prose            | done               |
| 9   | Toolbar icons 16px in the 26px box                             | done               |
| 10  | Start surface as three tiles                                   | done               |
| 11  | One row meta for Home and the panels                           | done               |
| 12  | A tag with no rows and one child folds into a path header      | done               |
| 13  | Every trusted person tickable; transport gated by availability | done               |
| 14  | Format control only for formattable snippets, one control      | done               |
| 15  | Quick Look rows: first tag as a word, then +N                  | done               |
| 16  | Settings pane height follows the window; sparse fields capped  | done               |
| N1  | "No matches" + Clear search when only a search is active       | done               |
| N2  | Tools panel: the redundant magnifier button                    | partly, see D12    |
| N3  | JSON tool: the one-line raw result box over the tree           | done               |
| N4  | Epoch tool: the single-value input stretched by the fill rule  | done               |
| N5  | Default device name                                            | no change, see D10 |
| N6  | Pinned tile names truncating                                   | no change, see D11 |

## Decisions

| #   | date       | decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | by                        |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| D1  | 2026-12-16 | **Reverses** `specs/2026-11-17-lan-sharing` ("people not on the same network are disabled… a picked person who drops off is unticked"). Every trusted person is tickable; Send now is enabled only when everyone picked is online, otherwise Create file… is the primary. Status "Offline" in `--text-meta`. The signing/expiry note goes. Main still answers an offline fingerprint with `offline` and opens no socket (`askPeer`), so nothing is sent to someone not on the network. | maintainer: implement all |
| D2  | 2026-12-16 | **Narrows** decisions 2 and 3 of `specs/2026-12-10-snippet-format-and-discard-all` (a select beside a Format button, which rejected a split button). The control shows only for JSON, XML, SQL or plain text (an `auto` snippet counts by what it is detected as), and is one split control: "Format as JSON" formats, its chevron picks another type and formats as it. The "else JSON" fallback stays only for plain text, where the label needs a type.                             | maintainer: implement all |
| D3  | 2026-12-16 | **Asks back** the tag word removed from Quick Look rows in v0.24 (#299): the first tag as `.tag-word` with its label, then a plain +N, right-aligned and capped at 96px with an ellipsis. The row stays one line.                                                                                                                                                                                                                                                                      | maintainer: implement all |
| D4  | 2026-12-16 | **Challenges** Settings ▸ Behaviour ▸ "List an item with several tags once, nested by its tags": the nesting stays, but a section with no rows of its own and exactly one child folds into a "parent / child" header (recursively), keeping the parent's colour. A parent with rows stays.                                                                                                                                                                                             | maintainer: implement all |
| D5  | 2026-12-16 | The reset sets `font-family: inherit` on `button, input, select, textarea`, and the `font-family: inherit` patches on form controls are dropped. The `font: inherit` lines stay: they also carry size, weight and line height, which the reset does not.                                                                                                                                                                                                                               | review sheet; scope       |
| D6  | 2026-12-16 | The comparison groups of the top bar (View, the document actions) render only once a comparison exists: a side loaded or being read, paste mode, a merge, or a snippet tab. The band keeps its height.                                                                                                                                                                                                                                                                                 | review sheet              |
| D7  | 2026-12-16 | A snippet's "needs content" line shows after a save attempt on an empty body, or once content was typed and removed. The Share key name error follows the same rule: after the name was edited or Enter pressed.                                                                                                                                                                                                                                                                       | review sheet              |
| D8  | 2026-12-16 | A row inside a tag section leaves out the tags on that section's path (a tag whose parts are a run of the path's parts). Home keeps the kind word ("Snippet · Diagram"); a panel leads with the format label. Home honours "Show tags on sidebar rows" like the panels.                                                                                                                                                                                                                | review sheet              |
| D9  | 2026-12-16 | Settings panes share one height, `min(72vh, 700px)`, so the rail still never moves between panes; text fields in a pane cap at 420px.                                                                                                                                                                                                                                                                                                                                                  | review sheet              |
| D10 | 2026-12-16 | The default device name already is the computer's name (`readComputerName`); the 12-hex id in the review is the Docker container's hostname. No change.                                                                                                                                                                                                                                                                                                                                | investigation             |
| D11 | 2026-12-16 | Pinned tile names stay one line (#144, Q7: every tile in a row the same height). A second line or a detail would break that rule; the name is already in `data-tip`.                                                                                                                                                                                                                                                                                                                   | house rule kept           |
| D12 | 2026-12-16 | The tools-palette button beside the Tools search keeps its place and loses its box (a flat `.btn-icon`, like every header affordance). Removing it would orphan the tools-scoped palette, its only way in; whether that palette stays is a separate question.                                                                                                                                                                                                                          | scope                     |
| D13 | 2026-12-16 | The JSON and XML tools share the free height equally between input, result and tree. The tree as the one filling box held the raw result at one line; the XML tool had the same defect.                                                                                                                                                                                                                                                                                                | review sheet, note N3     |
| D14 | 2026-12-16 | The start screen enters paste mode through its Pasted text tile; the toolbar's Paste mode appears with the comparison controls. Specs and the theme sweep go through `enterPasteMode`.                                                                                                                                                                                                                                                                                                 | follows D6                |
| D15 | 2026-12-16 | A setting's label reads in `--text` (it was `--text-meta`), so the note under it is the quieter of the two.                                                                                                                                                                                                                                                                                                                                                                            | review sheet, finding 7   |

## Theme check

Colour-affecting changes, each read against the 20 themes' tokens and held by a
sweep probe (`make theme-sweep`):

- Segmented control (1): the open segment is `--text` on `--bg`, the track a 7%
  `--text` mix over `--bg-raised`; the probe holds on-versus-track to the 1.15
  face step and the label to 4.5. contrast, beacon and volcano keep a keyline
  through `--field-edge` and `--tile-edge`.
- Start tiles (10): `--glyph-*` on `--well-*` over `--bg-canvas` (tinted on light).
- Setting note (7): `--text-meta` on `--bg-raised`.
- Recipient "Offline" (13): `--text-meta` on `--bg-raised`.
- Quick Look tag word (15): `.tag-word` label on the selected row's wash.

## Docs that go stale

None of README.md, docs/security.md or docs/standards.md describes these surfaces
at this level. The LAN spec's decision row is amended in place.

## Verification (2026-12-16)

- `make e2e` equivalent in the container: 942 passed, 10 skipped (the macOS-gated and perf specs).
- Theme sweep: 6680 measurements across 20 themes, none under floor. New probes: the open segment
  on its track (dialog and sidebar), the start tiles, the setting note, the recipient status, the
  Home and Quick Look tag words, and the Format control. The dialog segment's step on light is
  1.15, exactly the floor; every other theme is 1.19 or more.
- `npm run check`: green, coverage 100% statements, branches, functions and lines.
