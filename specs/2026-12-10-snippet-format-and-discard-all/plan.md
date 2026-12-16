# Snippet Format button, and Discard all for Claude's proposals

|                                         |                                                                             |
| --------------------------------------- | --------------------------------------------------------------------------- |
| **Status**                              | in-progress — built and validated; PRs open, not merged                     |
| **Progress**                            | 13 / 13 steps                                                               |
| **Branch**                              | `improvement/snippet-format-button` (bottom of a two-slice git-spice stack) |
| **Started**                             | 2026-12-10                                                                  |
| **Finished**                            | 2026-12-10 (build)                                                          |
| **Bugs found and fixed this iteration** | 1 / 1                                                                       |
| **Token baseline**                      | 2026-12-10T10:34:56Z                                                        |
| **Claude tokens used**                  | 23,428,562 processed, from 10:34 UTC                                        |

Issues: [#286](https://github.com/mindaugaskasp/diff-bro/issues/286) and
[#287](https://github.com/mindaugaskasp/diff-bro/issues/287).

## Problem

1. **A snippet holding JSON or XML often cannot be formatted.** Format exists only
   as an item in the snippet's ⋯ menu (`useSnippetDocMenu.js`), and it is enabled
   only when the snippet's language is `json`, `xml`, `sql` or `mermaid`
   (`useSnippetDraft.js`, `canFormat`). A plain-text, Markdown or Claude-prompt
   snippet containing JSON gets a disabled item and no visible button.
2. **Clearing several Claude proposals is one tick per proposal.** `ProposalsGroup.vue`
   offers Select, then Discard N; there is no select-all and no discard-all.

## Solution

1. A type select (JSON, XML, SQL) and a **Format** button lead the snippet's
   actions in the top bar. Format rewrites the content as the chosen type and
   leaves the snippet's language alone.
2. A **Discard all** button beside Select in the proposals header, behind a
   confirmation, with the existing 8-second Undo afterwards.

| option                                            | why not                                                        |
| ------------------------------------------------- | -------------------------------------------------------------- |
| Split button, or a menu per click                 | Maintainer chose a select beside a button.                     |
| Format also sets the snippet's language           | A prompt holding a JSON example must stay a prompt.            |
| Keep the "Format this snippet?" dialog            | Format is an unsaved edit; Undo and Discard already revert it. |
| Format controls in the status bar (board F2)      | Maintainer chose the top bar (F1).                             |
| Discard all as an icon (board D2)                 | Maintainer chose the text button (D1).                         |
| Discard all with Undo only, or Select all instead | Maintainer chose a confirmation first.                         |

## Scope

**In:**

- Snippet document: type select + Format button; the ⋯ menu's Format item goes
  (Mermaid keeps Repair there, with its confirmation, unchanged).
- Proposals header: count as a chip, Discard all button, confirmation dialog.

**Out:**

- Formatters for other types (YAML, HTML, CSS). The three that exist are used.
- Formatting in the Quick Look editor sheet.
- Accept all.
- Any change to the snippet's stored language, to MCP, or to the inbox files'
  lifetime.

## Design

**Source of truth:** https://claude.ai/artifact/GjVsgVhcVdo17dXxPgJj7s, page
_Format and Discard all_.
**Approved design:** boards F1, D1 (as corrected after the overlap comment) and
the confirmation, chosen by the maintainer on 2026-12-10. They are quick
live-app renders, rougher than the build; sign-off of this plan is the sign-off
of those three boards.

| artboard                       | shows                                           |
| ------------------------------ | ----------------------------------------------- |
| Format · Today                 | A JSON-looking snippet with no Format control   |
| F1 · In the top bar (chosen)   | Select and Format leading the snippet's actions |
| F2 · In the status bar         | Not chosen                                      |
| D1 · Text button (chosen)      | From Claude [4], Discard all, Select            |
| D2 · Icon button               | Not chosen                                      |
| Discard all · the confirmation | Title, one line, Cancel / Discard all           |

Rules and tokens:

- **Select:** a native `<select>` at `--control-h-sm`, drawn as a resting `.btn`
  (plain, hover face) with a chevron from `<AppIcon>`. No shared select class
  exists for a toolbar today; one is added to `ui.css` (`.btn-select`), not
  scoped, so a second toolbar can use it.
- **Format button:** `.btn.btn-sm`, label Format, sentence case. Disabled with no
  content, and for a secret snippet while it is masked.
- **Starting type:** the snippet's language when it is `json`, `xml` or `sql`;
  else `json` when the trimmed content starts with `{` or `[`; else `xml` when it
  starts with `<`; else `json`. It follows the snippet when another is opened,
  and stays where the reader put it while the same snippet stays open.
- **Result:** valid content is rewritten and the snippet becomes an unsaved edit.
  Invalid content is left untouched and a notice names the type: "Not valid
  JSON."
- **Proposals header:** title `From Claude`, then `.count-chip` with the count,
  then `Discard all` (`.btn.btn-sm.btn-ghost`), then Select. Discard all shows
  with two or more proposals and hides while selecting.
- **Dialog:** `BaseDialog`, width 420px. Title "Discard all proposals?". Body
  "{n} proposals from Claude will be discarded." Actions Cancel (`.btn-ghost`),
  Discard all (`.btn-primary`). Escape and Cancel change nothing.

### Theme verdict — all 20

No new colour pair: every surface is an existing class whose pairs
`check:themes` and the sweep already hold (resting and hovered `.btn`, ghost
button, primary button, count chip, dialog). The sweep still gains the new
surfaces, so the composed result is measured rather than assumed.

| theme                                                             | ground  | verdict       | note                                   |
| ----------------------------------------------------------------- | ------- | ------------- | -------------------------------------- |
| light, solar, sepia, meridian, linen, bloom, vector               | light   | pass by reuse | sweep to confirm                       |
| dark, neon, nord, dim, nyan, matrix, amber, tide, ember, graphite | dark    | pass by reuse | no accent glow added                   |
| contrast, beacon, volcano                                         | keyline | pass by reuse | `.btn` keeps its resting keyline there |

## Security rules touched

None: no IPC, no fs, no crypto, no dependency, no external link. Formatting
runs in the renderer on text already in memory, with the formatters the app
ships. Discard all calls the existing `inboxDiscard` once per proposal, exactly
as Discard N does, after the same Undo window. A secret snippet is formatted
only while revealed, as editing it already requires.

## Test plan

- **unit** — `tests/renderer/utils/formatType.test.js`: the starting type for a
  language and content; the list of types.
- **unit** — `tests/renderer/composables/useSnippetFormat.test.js`: formats as the
  chosen type without touching language; invalid content leaves it unchanged and
  reports; nothing to do on empty content.
- **unit** — `tests/renderer/features/claude/claudeStore.test.js`: `discardAll(kind)`
  hides every pending proposal of that kind and no other, offers one Undo for
  all of them, finalises through `inboxDiscard`, and is a no-op on an empty list.
- **e2e** — `e2e/snippet-format.spec.mjs`: a plain-text snippet holding minified
  JSON; the select starts on JSON; Format pretty-prints it; the language is still
  plain text; Save is enabled; with XML chosen on the same content nothing
  changes and the notice shows.
- **e2e** — `e2e/claude-proposals-discard-all.spec.mjs`: with three proposals, the
  header shows the chip and Discard all; Cancel keeps them; confirming removes
  them and shows Undo; Undo brings them back; with one proposal there is no
  button. Proposals are seeded through the store, as the sweep does.
- **theme sweep** — surfaces `snippet-format` (select, button) and
  `proposals-discard-all` (chip, button, dialog).
- **red → green** — each test watched failing first.
- **seed fixtures** — none.

## Docs impact

| surface                                     | needed? | what changes                                                         |
| ------------------------------------------- | ------- | -------------------------------------------------------------------- |
| `README.md`                                 | no      | Names neither feature.                                               |
| `docs/screenshots/*.png`                    | no      | No captured frame shows a snippet's action bar or a proposals group. |
| `docs/features.md`                          | yes     | Snippets: Format and its types. Claude: Discard all.                 |
| `docs/roadmap.md`, `docs/brand/roadmap.svg` | no      | Not roadmap items.                                                   |
| `docs/standards.md`                         | yes     | One line for `.btn-select` beside the control-scale rule.            |
| `design/components/`                        | yes     | Regenerate `app.css`.                                                |

## Delivery

| #   | slice                                         | branch                              | base   | PR  | status |
| --- | --------------------------------------------- | ----------------------------------- | ------ | --- | ------ |
| 1   | Spec, render, Format select and button (#286) | `improvement/snippet-format-button` | `main` |     |        |
| 2   | Discard all (#287), docs                      | `improvement/proposals-discard-all` | 1      |     |        |

One tag for both.

## Implementation plan

Slice 1

- [x] 1. Failing `formatType.test.js`; then `utils/formatType.js`.
- [x] 2. Failing `useSnippetFormat.test.js`; then `composables/useSnippetFormat.js`, taking the formatters out of `useSnippetDraft.js` (its function is at its 162-line ratchet and must shrink, not grow). Repair stays as it is.
- [x] 3. Failing `e2e/snippet-format.spec.mjs`.
- [x] 4. `.btn-select` in `ui.css`; select and button in `SnippetEditorActions.vue` (split out a `SnippetFormatControl.vue` if the file would pass its caps); the menu's Format item removed for non-Mermaid.
- [x] 5. Copy in `en.json`; pseudolocale regenerated.
- [x] 6. Sweep surface `snippet-format`.

Slice 2

- [x] 7. Failing store test; then `claudeStore.discardAll(kind)`.
- [x] 8. Failing `e2e/claude-proposals-discard-all.spec.mjs`.
- [x] 9. `ProposalsGroup.vue`: chip, button; `ProposalsDiscardAllDialog.vue` on `BaseDialog` inside the claude slice.
- [x] 10. Copy in `en.json`; pseudolocale regenerated.
- [x] 11. Sweep surface `proposals-discard-all`.
- [x] 12. `docs/features.md`, `docs/standards.md`, design kit.
- [x] 13. `/validate`, full e2e in the container, PRs.

## Decisions

| date       | decision                                                                                                                  | why                                                       | rejected                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------- |
| 2026-12-10 | 1. Formatting never changes the snippet's language                                                                        | Nothing changes that was not asked for                    | Set language; set it only from plain text |
| 2026-12-10 | 2. A select beside a Format button                                                                                        | Maintainer's choice                                       | Split button; menu                        |
| 2026-12-10 | 3. Types JSON, XML, SQL; starts on the language, else the content's look, else JSON                                       | The three formatters that exist                           | JSON and XML only                         |
| 2026-12-10 | 4. No confirmation for Format                                                                                             | It is an unsaved edit                                     | Keep the dialog                           |
| 2026-12-10 | 5. Controls in the top bar (F1)                                                                                           | Maintainer's choice                                       | Status bar                                |
| 2026-12-10 | 6. Discard all confirms first, Undo still follows                                                                         | Maintainer's choice                                       | Undo only; Select all                     |
| 2026-12-10 | 7. Discard all is a text button; the count becomes a chip so it fits (D1)                                                 | Maintainer's choice, and the overlap they flagged         | Icon button                               |
| 2026-12-10 | 8. Discard all shows with two or more proposals, and not while selecting                                                  | One proposal has its own Discard; selecting has Discard N | Always shown                              |
| 2026-12-10 | 9. The select keeps the reader's choice while the same snippet is open                                                    | Formatting twice should not need re-picking               | Re-derive on every edit                   |
| 2026-12-10 | 10. Mermaid's Repair keeps its menu item and its confirmation                                                             | Not asked for; a repair's effect is less obvious          | Move it beside Format                     |
| 2026-12-10 | 11. One spec and one tag for both issues                                                                                  | Two small changes asked for together                      | Two specs                                 |
| 2026-12-16 | 2 and 3 narrowed (design review D2): shown only for JSON, XML, SQL or plain text, as one split control "Format as JSON ▾" | A select naming a language read as the snippet's language | the select beside a button                |

Decisions 8 to 11 are mine and have not been asked.

## Validation

- [x] `/validate` — three findings fixed, one left open (Repair's confirmation
      still reads "Format this snippet?"; it predates this change and decision
      10 leaves Repair alone). Full report in `quality-audit.md`.
- [x] `npm run check` — exit 0. 369 test files passed, 1 skipped. Coverage
      95.7% statements, 89.15% branches, 96.51% functions, 96.8% lines.
- [x] UI seen running — full e2e in the container: 819 passed, 4 skipped, 2
      failed. The 2 were `doc-syntax-footer.spec.mjs` asserting Format in the ⋯
      menu and its confirmation; rewritten in slice 1 to the approved behaviour
      and rerun green with the Format, Discard all, MCP and Repair specs (20
      passed). The built Format control was checked by eye against board F1.
- [x] theme sweep with the new surfaces — `snippet-format`, `proposals-header`
      and `proposals-discard-all` pass on all 20 themes.
- [x] every Docs-impact "yes" done.
- [x] token usage measured, header row filled.

Bug found and fixed: `formatXml` and `formatSql` reindent any text, so the new
type select would have "formatted" JSON as XML; both are validated first.

### Token usage

| category    |         tokens |
| ----------- | -------------: |
| input       |             62 |
| output      |         35,544 |
| cache write |         59,570 |
| cache read  |     23,333,386 |
| **total**   | **23,428,562** |

**Outcome:** built in two slices and validated locally. Not shipped until the
stack is merged and tagged.
