# Roadmap

<img src="brand/roadmap.svg" width="100%"
     alt="Roadmap board — ten tracks. Claude connection, shipped: read the library over stdio, proposals wait in Snippets and Diffs. Developer workflow, shipped: dependencies as lockfiles, compare a git revision, a three-way merge view. Spreadsheet · finance: amounts read as amounts, delta and net variance, reading a big diff, caps that announce themselves. Diagrams: sequence · gantt · pie, click a change to pan to it. Comparing more: folder compare, image pairs — a decision first. Signing: macOS Developer ID, Windows deferred. Onboarding, shipped: tours you do, a release offers its own tour, one tip a day. Local network sharing, shipped: add someone with a pairing code, send diffs and snippets sealed, a bell, silencing, stop sharing.">

<sup>Board is `docs/brand/roadmap.svg` — hand-authored, edit it alongside the
sections below.</sup>

---

## Spreadsheet

**Built** — formulas captured and normalised to R1C1 (`toR1C1.ts`), number formats
(`CellDisplayFormatter.ts`), materiality tolerance, change register, hidden state + error
cells, columns paired by header — found under a title row, not assumed to be
row 1 — rows paired by the columns that name them, `.csv`/`.tsv` through the
same grid.

```mermaid
flowchart TB
  subgraph mainp["main — src/Modules/Spreadsheet/"]
    direction TB
    z["FflateArchiveAdapter · InflationPolicy — bomb caps"]
    p["SharedStringsParser · StylesParser · WorkbookPartParser<br>rels · number formats · hidden state"]
    sh["SheetParser — values + sparse cell extras<br>toR1C1 · CellDisplayFormatter"]
    z --> p
    p --> sh
  end
  sh --> ad["workbookComparable<br>delimitedComparable — delimited text"]
  subgraph rend["renderer"]
    direction TB
    ad --> ac["headerPairing<br>scans past a title row"]
    ac --> dw["diffWorkbooks · diffSheets<br>cell identity"]
    dw --> al["alignRows — signatures + tolerance<br>matchRowsByKey — key columns"]
    al --> g["SpreadsheetGrid.vue"]
    al --> cr["changeRegister --> diff:exportFile"]
  end
```

- Capture is not evaluation: nothing in `src/Modules/Spreadsheet/` computes a formula, and
  the reader still refuses a DOCTYPE and caps every part it inflates

**Reopened.** The track closed against a _model_ diff. Comparing _data_ — a
trial balance, a GL export, a board pack — hits the gaps below.

```mermaid
flowchart LR
  subgraph now["now"]
    direction TB
    c["3 · amounts read as amounts"]
    d["4 · Δ and net variance"]
  end
  subgraph next["next"]
    direction TB
    e["5 · reading a big diff"]
    f["6 · caps that announce themselves"]
  end
  now --> next
```

**1 · row identity** and **2 · header row offset** are done.

- `matchRowsByKey.ts` pairs rows by one column or several, wherever they sit, so
  a re-sorted export reads as the figures that moved. Duplicate keys pair in
  order of occurrence and are COUNTED, never hidden — the panel says so
- `headerPairing` scans for the first row that reads as a header (capped at 10)
  instead of reading `rows[0]` and dropping to positional pairing; the band
  names the row it used when it was not the first
- The hovered row is marked in BOTH grids — they are two `<table>`s, so `:hover`
  in one cannot reach the row aligned with it in the other

**Open.**

- **3 · amounts read as amounts** — `CellDisplayFormatter.ts` renders date, time and percent;
  everything else falls through to the raw float, so a P&L shows `1234567.891`
  and never `(1,234)`. A currency or rounding change is invisible today
- **4 · Δ** — nothing computes the difference. Per cell, net per column, and
  whether both sides still foot — in the grid and in the register
- **5 · reading a big diff** — no changes-only view, no next/prev, no search, no
  "twenty biggest movements". On 40k rows the grid is scroll-and-hope
- **6 · silent caps** — the 400-char formula cap (`FORMULA_CAP`, `formulaCap.ts`) makes two long
  formulas sharing a prefix compare EQUAL; `maxMetaCells` (`readerDefaults.ts`) drops
  formula and format comparison past 100k cells; `delimitedComparable.ts` sets `truncated`
  and nothing renders it. A cap that hides is worse than a cap
- **Tolerance** takes a threshold of your own now (`useToleranceChoice.ts`,
  percentage or raw), but it is still global and still `abs` OR `pct`
  (`TolerancePolicy.ts`); materiality is "under €100 AND under 0.5%", per
  column. Date serials are now exempt (`meta.dt` — a percentage of 45870 is
  months), but a bare year in a General-formatted cell still reads as an amount,
  which only per-column thresholds fix

Off the board, unsequenced:

- **structure** — `definedNames` already sit in the parsed `workbook.xml`, and a
  repointed named range rewrites every formula that uses it; hidden COLUMNS go
  unread though rows do not; then merged cells, data validation, conditional
  formatting, comments
- **the deliverable** — a CSV of a workbook diff hands the reader the wrong
  format back (`changeRegister` --> `diff:exportFile`). Wanted, in order of
  value: a highlighted **`.xlsx`** that opens as a workbook with the changed
  cells marked and the register as its own sheet; a **PDF / print** file note —
  title block, totals, the register — that goes into a workpaper unedited; an
  exec summary; a per-change note ("FX revaluation") carried into the export;
  provenance on the register
- **totals that stop agreeing** — the grid has every cell and never checks the
  arithmetic: a sum row that no longer matches its components after the change
  is the single most useful thing a finance reader wants flagged, and it is
  computable from what `diffSheets.ts` already holds
- **statement mode** — match rows by a date+amount key and show only what is
  unmatched, rather than aligning positionally. It is the bank-statement and
  ledger shape, and the same one a household needs for "what is new since last
  month" (`alignRows.ts`, `opts.keyColumn`)
- **reconciliation** — many-to-one matching, unmatched on both sides,
  group-by-account rollups. A different engine from row alignment: decide
  whether the track goes there before building toward it
- **compare against the saved copy** — the vault already holds an encrypted
  earlier version of a file; one click to diff what is on disk against it is a
  shorter path than finding the old file (the Vault module's store)
- **order-insensitive text** — the same "identical, differently ordered" problem
  outside structured formats. Specced, semantics undecided:
  `specs/2026-08-02-unordered-text-compare/`
- Still out of scope: pivot tables, charts

---

## Diagrams

**Built** — `.mmd` pairs compare as pictures: both sides parse through mermaid's
own `getData()` (`diagramModel.ts`), the graphs diff (`diffDiagrams.ts`, renames
paired on label), and one union source carrying both revisions renders once
(`unionSource.ts`) so a single layout means an unchanged node cannot drift.
Focus keeps the changes plus a ring of context and says what it hid
(`focusDiff.ts`). Split view lays the two revisions side by side instead.
The union renders at its own size and the stage pans, zooms and fits around it
(`useZoomPan`) — a 35-node map opens legible instead of shrunk to the pane.

```mermaid
flowchart LR
  a[".mmd × 2"] --> m["diagramModel.ts<br>mermaid getData()"]
  m --> d["diffDiagrams.ts<br>added · removed · changed · renamed"]
  d --> f["focusDiff.ts<br>context radius"]
  f --> u["unionSource.ts<br>one source, both revisions"]
  u --> v["DiagramDiffViewer.vue<br>+ change rail"]
```

- A `.mmd` pair opens AS a picture — every load path takes the view from the
  files, and a restored snapshot that recorded none does too rather than
  falling back to text (`shouldRestoreSemantic`)
- Status is encoded twice — colour AND stroke pattern — and the three tokens are
  held to a contrast floor and a pairwise ΔE floor on all 20 themes by
  `checkThemeDepth.ts`
- Labels come from the compared files, so the union emitter strips the
  characters that would open a directive or a statement (rule 6)

**Open.**

```mermaid
flowchart LR
  subgraph now["now"]
    s["sequence · gantt · pie<br>each needs its own extractor"]
  end
  subgraph next["next"]
    c["click a change to pan to it"]
  end
  now --> next
```

- **the other diagram types** — `sequence`, `gantt`, `pie`, `journey`,
  `gitGraph`, `mindmap` and the rest expose a bespoke db (`getActors`,
  `getSections`, `getCommits`) with no shared shape, so each is its own
  extractor. They keep the text diff and the toggle stays hidden
- **the register is read-only** — a row names a change you then hunt for by eye;
  clicking one should pan the diagram to it
- Still out of scope: editing a diagram from the diff view

---

## Developer workflow

**Built.** The three artifacts a developer spends the day on, read the way the
rest of the app reads a spreadsheet: as meaning, not as lines.

```mermaid
flowchart LR
  subgraph deps["dependencies"]
    l["Comparison/Domain/Lockfile — npm · pnpm · yarn · go · composer"]
    d["diffLocks — added · removed · bumped<br>direct vs carried"]
    l --> d
  end
  subgraph git["revisions"]
    g["Merge GitGateway — fenced rev-parse + show"]
    c["compare HEAD~1:path"]
    g --> c
  end
  subgraph merge["three-way merge"]
    m["index :1: :2: :3: — no markers on screen"]
    f["conflicts list — every file, any order"]
    v["MergeView — ours │ result │ theirs, middle editable"]
    w["ConflictWalkService — every write verified"]
    m --> f --> v --> w
  end
```

- **Dependencies** — a lockfile pair reads as the packages that moved and which
  of them you asked for. Nothing is fetched; every fact is in the file
- **Revisions** — `diffbro compare HEAD~1:src/app.js src/app.js`. `git show`
  behind a fence: fixed argv, no shell, the repo root computed in main, hooks
  and the fsmonitor disabled, every inherited `GIT_*` dropped
- **Merge** — `git mergetool` now finishes, and opens on the LIST: every
  conflicted file, what is left and what is done. Take a whole side from a row,
  or open one in the three-pane view — the two branches either side, named by
  branch, and the file you are producing in the middle as a real editor. Sides
  come from the index, so no `<<<<<<<` reaches the screen; a button on each
  pane's inner edge moves that side across, F7 walks the conflicts, and typing
  IS the answer where neither side was right. Files are answered in any order.
  This CROSSES "Diff Bro never writes files", deliberately: the app had already
  registered for the job. The renderer names a row by INDEX and never a path,
  every write is re-verified against git's unmerged list on the way in, and the
  launcher waits so `trustExitCode` is honest

**Open.** TOML lockfiles (`Cargo.lock`, `poetry.lock`) need a parser this repo
does not have. A revision PICKER — the app takes a revision, it is not a git
client. Breaking-change classification for OpenAPI and GraphQL, which is the
same thesis pointed at a contract.

---

## Comparing more

**Open — and gated on a decision, not a build.** Each of these is its own
engine; the track starts by choosing which of them Diff Bro wants to be.

```mermaid
flowchart LR
  subgraph decide["decision first"]
    direction TB
    f["folder compare<br>two trees aligned by path"]
    i["image pairs<br>side-by-side · onion-skin · pixel Δ"]
  end
```

- **folder compare** — two directory trees aligned by relative path, any pair
  drilling into the existing viewers. Needs a recursive-read IPC surface with
  caps (rule 6) before any UI exists
- **image pairs** — the adapter registry already takes a `{ kind }` comparable,
  so the seam exists; which diff to draw (side-by-side, onion-skin, pixel
  delta) is the decision

---

## Onboarding

```mermaid
stateDiagram-v2
  [*] --> launch
  launch --> offer: fresh install
  launch --> app: existing profile
  offer --> core: drag the samples in, or Load them for me
  offer --> app: Skip, or two files of your own
  core --> app: compare, save, find; or Skip
  app --> tour: Settings ▸ General ▸ Tours, Help ▸ Tours…
  app --> releaseCard: an update ships a tour
  releaseCard --> tour: Show me
  app --> tip: first front on a new day, once quiet
  tip --> showMe: Show me
```

Done. Tours you do, a release card, and daily tips (#114).

- Done. Each step rings one control and advances on its event; no Next, no Back, only Skip ends a tour
- Done. Core, Snippets and Diagrams tours; seen state per tour id in `onboarding.json`
- Done. A release tour is offered once, merged across skipped versions; never on a fresh install
- Done. One tip a day, top right; ×, Knew this already, Don’t show tips again; Show me rings the control
- Done. A release's tips go first while it runs (`release`, `introducedIn`)
- Done. Settings ▸ General ▸ Tours holds every tour and both switches
- Open. A Share tour, once a sample contact exists

---

## OS integration

```mermaid
flowchart TD
  finder["Finder / Explorer<br/>Open with"] --> ev{how it arrives}
  ev -->|macOS| of["app.on('open-file')<br/>fires BEFORE whenReady"]
  ev -->|Windows / Linux| argv["argv, cold or second-instance"]
  of --> route
  argv --> route["openWithOf → allowCliPath → deliver"]
  route --> cycle{active tab}
  cycle -->|opened by this flow,<br/>left filled, right empty| right["fill RIGHT"]
  cycle -->|anything else| left["NEW TAB, fill LEFT"]
```

Done. Diff Bro is in the OS "Open with" list for text and data files.

- `openWithOf` sits BESIDE `parseLaunch`, never inside it: `launchWords` strips the
  first path as the entry point, which is exactly the slot the OS uses
- Fixed a launch-time crash it exposed — two files selected at once parsed the
  second as a verb, and the main entry reported the error and `exit(1)` before a
  window existed
- Unpackaged, argv[1] is the entry SCRIPT, not a document. Read as one it opened
  the app's own source
- The 1-left / 2-right / 3-new-tab cycle is DERIVED from tab state, not counted:
  a counter desyncs the moment a tab is closed between two opens
- Finder sends one event per file, so the placements are serialised — otherwise
  two files that should compare land in two tabs
- `role: Viewer` / `rank: Alternate`: offered, never the default handler.
  `.diffbro` and `.diffbrokey` are the app's own and are `rank: Owner`
- Open: Linux `.desktop` MIME registration is emitted but unverified
- Open: `.xlsx` is deliberately not associated

---

## Claude connection

**Built**: `diffbro mcp`, a windowless stdio MCP server in the app binary.
Behind a signed grant in Settings ▸ Integrations it offers:

- list and read snippets and saved diffs (never secrets, never received diffs);
- a unified diff of two texts;
- proposals for a new snippet or comparison, which wait atop Snippets or Diffs
  under **From Claude**, and open as editable tabs, until accepted.

Every call is logged by tool and item name.

**Next**:

- **Propose edit:** an edit to an existing snippet, shown as a diff against the
  current version.
- **Received diffs:** a separate, explicitly worded scope.
- **Windows:** confirm the headless launch keeps its stdio pipes, done by hand
  on a Windows machine before the feature is advertised there.

## Local network sharing

**Done.** DiffBro instances on one network share keys, diffs and snippets
directly: mDNS discovery and one TCP listener, fenced in `src/Modules/LAN/Infrastructure/`.

```mermaid
flowchart LR
  find["mDNS<br>_diffbro._tcp"] --> add["Add: pairing code<br>commit-then-reveal"]
  add --> trust["trusted-keys.json"]
  trust --> send["Send now<br>sealed envelope"]
  send --> offer["dialog · bell<br>Silence for ▾"]
  offer --> tab["opens in a tab"]
  trust --> stop["Stop sharing<br>signed notice"]
```

- Done. Add someone with a one-time pairing code (copy, paste, countdown, one try); they confirm a short code and you add each other in one go, from Settings or the Share dialog.
- Done. Send diffs and snippets, sealed as a `.diffbro`; people not on the
  network are disabled in the Share dialog.
- Done. Receive in a dialog queued "1 of N"; Silence for 1 min to Forever; a bell
  beside the gear.
- Done. Stop sharing removes the key, deletes what waits, tells them (signed).
- Open. IPv6-only networks (discovery is IPv4 today).
- Open. Escape with a menu open inside a dialog closes the dialog too.

## Snippets

```mermaid
stateDiagram-v2
  [*] --> view: open a snippet
  view --> plain: Edit, then Plain
  view --> rendered: Edit, then Rendered
  plain --> rendered: toggle
  rendered --> plain: toggle
  plain --> text: Monaco edits the source
  rendered --> dom: caret edits the DOM
  dom --> text: domToBlocks + serialize
  text --> [*]: Save
```

Done. Snippets open as tabs beside the comparisons, not in a dialog: the whole
window to edit in, History docked beside the snippet, Compare with… into a new
comparison, and a draft that survives switching away.

- One tab model: a tab is `kind: 'diff'` or `'snippet'`; a snippet tab carries a
  blank comparison so `diffStore` still mirrors the active tab
- A blank comparison is the start surface — the strip hides it and `+` returns
  to it, so empty tabs never pile up behind the strip
- A snippet tab is stored by id only: a draft's text in the session would put a
  secret's plaintext on disk

Done. The rendered view of a Markdown or Jira snippet is editable — WYSIWYG, not
a preview.

- Two parsers already emitted ONE block tree, so the read-back is shared
  (`domToBlocks`) and only the markers differ (`markdownSerialize`,
  `jiraSerialize`)
- The DOM is the source of truth while typing; the tree is re-parsed only when
  the text changes from outside, or the caret jumps to offset 0 on every key
- An external change REBUILDS the subtree rather than patching it — typing left
  Vue's vdom stale, and patching from a stale tree corrupts it
- Paste reads `text/plain` only. The default inserts the clipboard's `text/html`,
  which is markup landing in the DOM behind Vue's back (rule 8)
- The toolbar edits the DOM here, not the source: an offset into rendered text
  does not map onto one into markup — `**bold**` is 8 characters and shows 4
- Task boxes tick where they are drawn, writing `- [x]` back
- Round trips normalise spelling, never structure: `* item` → `- item`,
  `_em_` → `*em*`, `bq.` → `{quote}`. Asserted one by one, so a widening fails
- Open: `{code:java}` still loses its language — `parseJira` drops it before the
  tree exists
- Open: undo/redo does not span the two views; Monaco owns its own stack

---

## Toolbar

```mermaid
flowchart LR
  m["measure the action row"]
  b{"icons fit?"}
  ico(["every action an icon<br>Save keeps its word"])
  fold(["fold into ⋯<br>Save pinned"])
  m --> b
  b -->|yes| ico
  b -->|no| fold
```

Done. The toolbar shares the tab row (#144). The four display toggles collapse
into one `View` button with a count chip; the document actions shed in two rungs,
and the tabs give ground before any of them folds.

- Every action is one unit wide, so only the labelled Save is measured
- The count chip counts options CHANGED from their default, not options that are
  on — split view and diagram focus both default to on
- `.options` is `flex: 1; min-width: 0` with the auto margin on its first child;
  an end-justified row spills overflow backwards where `scrollWidth` cannot see it

Zoom belongs to the COMPARISON, not to the window.

- `Cmd +/-/0` scale document content: every Monaco editor (merge included), the
  grid, the structural, streamed and dependency rows, the rendered Markdown/Jira
  view, diagrams and the paste boxes, all through `--diff-zoom` on `.content`.
  The toolbar, sidebar, dialogs and menus never move
- The level is kept in `zoom.json` and comes back on the next launch until Reset;
  a kept value is held to the ladder's ends, a corrupt one is 100%. Settings
  drafts it like its other controls, so a discard keeps a zoom made before it
  opened
- A snippet's run output pane has its own level, on the same ladder: with focus
  inside the pane `Cmd +/-/0` (and the pane's own `− 100% +`) zoom only the
  pane, anywhere else they zoom the document. One level for every pane, kept in
  `outputZoom.json` until its Reset; no Settings control writes it, so a draft
  never holds it
- Chromium's own zoom is pinned off at the frame — `setVisualZoomLevelLimits(1, 1)`
  plus a `zoom-changed` reset, because pinch and Ctrl+wheel are two more ways in
  besides the accelerators
- A virtualized view zooms its ROW HEIGHT in step with its font, or the spacers
  describe a list of a different size than the one drawn. The grid had
  `height: 24px` in CSS beside a `GRID_ROW_H` of 24 in JS — two copies of one
  fact, true only while nothing moved either

---

## Minimalist redesign

Shipped (#144, folding in #121 and #142), in eleven slices. See
`specs/2026-10-28-minimalist-redesign/plan.md`.

- Plain controls, one type stack and three weights
- One top row: tabs and icon actions, under a menu strip on Windows and Linux; a
  segmented control instead of the rail
- Nested tag sections with `#` search; Claude's proposals atop Snippets and Diffs
- A document is its name, its tags and its text; a comparison names its panes at
  their top right, with no slot band or hint bar
- Tools and Home as an icon grid; dialogs as sheets with quiet fields, whose
  body scrolls
- Quick Look-up as one fixed Spotlight-style card
- A System theme that follows the OS, the new default

---

## Code signing

```mermaid
flowchart LR
  cert["Apple Developer ID"] --> id["electron-builder.yml:80<br>mac.identity"]
  id --> fuse["re-enable<br>EnableEmbeddedAsarIntegrityValidation"]
  fuse --> ci[".github/workflows/release.yml<br>signing + notarization secrets"]
  ci --> out(["signed · notarized"])
```

- The fuse is off _because_ nothing is signed — `electron-builder.yml` header
  documents the dependency
- Notarization is automated by electron-builder; no app change needed

---

## Language

```mermaid
flowchart LR
  cat["src/Shared/I18n/en.json<br>one catalogue"]
  r["renderer — vue-i18n"]
  m["main — @intlify/core<br>menus, native dialogs"]
  xa["en-XA — generated<br>accented · bracketed · +40%"]
  g["npm run check:i18n<br>missing key · stale pseudolocale"]
  cat --> r
  cat --> m
  cat --> xa
  xa --> g
  cat --> g
```

Done. Chrome reads from one catalogue; Settings ▸ Appearance switches it, menus
included, without a restart.

- `Domain/` exports key IDs and never calls `t()` — it is pure, and a string
  resolved at module load freezes the locale the app started in
- A sentence wrapping inline markup is ONE `<i18n-t>` message with named slots;
  fragments cannot be reordered by a translator
- Syntax examples (`[text|url]`, `{code}`) never enter the catalogue — vue-i18n
  reads them as plural separators and interpolation

**Open.** No second language ships yet: `en-XA` is a generated pseudolocale for
testing, not a translation. Adding a real locale is a data file plus one row in
`LOCALES`. RTL is untouched — no `dir` handling, no logical-property sweep.
