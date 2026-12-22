# DiffBro — project instructions

Offline-only desktop diff viewer. Electron + electron-vite + Vue 3 + Pinia +
Monaco, in strict TypeScript.

The engineering standards this repo runs on — commands, the hard security
rules, coding standards, testing rules and workflow — live in
**[docs/standards.md](docs/standards.md)**. They apply to every change; the
file below is imported into context automatically.

@docs/standards.md

## Working here

- **`src/`, `tests/` and `scripts/` are TypeScript only.** A `.js`, `.mjs`,
  `.cjs` or `.jsx` file there fails ESLint, and no inline comment can switch
  that off. New code goes in a module (`src/Modules/<Name>/`), the shell
  (`src/App/`) or `src/Shared/`, under the import rules, class rules and naming
  vocabulary in the standards. E2E specs live in `tests/e2e/`, mirroring `src/`
  (`Modules/<Name>/`, `App/<Concern>/`, `Shared/Ui/<Area>/`; helpers in
  `Support/`). The decisions are in `specs/2026-12-10-typescript-migration/plan.md`
  and `specs/2026-12-16-scripts-e2e-typescript/plan.md`.
- **Never `git commit` unless explicitly asked.**
- **Run `npm run check` before declaring any task done** — oxlint, ESLint,
  types, the style, theme, architecture, unused-code, mirror, case, folder,
  interface and i18n guards, then every test at 100% coverage, then the build.
- **Grill the user before proposing a spec, design or technical artifact.**
  Ask about every open detail first — behaviour, edge cases, scope, wording,
  what is out — one question at a time with a recommended answer (the
  `grilling` skill), until nothing is left to guess. Only then draw a canvas or
  write a plan; a draft built on guesses comes back as a redesign.
- Three standards get skipped most often, so they are restated here:
  - **A bug gets a failing test first.** Red → green, or the test guards
    nothing.
  - **The offline guarantee, the renderer/main split and the crypto
    invariants are non-negotiable.** See the hard security rules.
  - **A UI change is checked against all 20 themes** before it is proposed,
    not after it is built.
  - prose / overly verbose comments must be removed / trimmed before stating feature is done. Code must be self describing.

## Where each kind of test runs

- **Unit tests run natively.** `npm test`, or `npm run check` for the full gate.
- **Docker exists because E2E needs a virtual display.** `make e2e` builds and
  drives the suite inside the running container; `make up` starts it, noVNC at
  <http://localhost:6080/vnc.html> (loopback only). Anything else needing a live
  app — `make theme-sweep`, `make screenshots`, `scrot`/`xdotool` layout
  checks — runs there too.
- **On macOS, run E2E on the host instead.** Faster for a single spec, and the
  only way to run the macOS-gated ones:

  ```sh
  npm run build
  env -u ELECTRON_RUN_AS_NODE npx playwright test tests/e2e/<path>.spec.ts
  ```

  - `env -u ELECTRON_RUN_AS_NODE` is **not optional** — the agent shell exports
    it and Electron then silently runs as plain Node. The tell is
    `electron --version` printing a Node version, or `Process failed to launch!`.
  - Add `E2E_WORKERS=1` for more than one spec: the display pool is X11-only, so
    a second worker off Linux throws rather than share the system clipboard.
  - Windows are hidden by default: every window starts with `show: false`,
    Chromium still renders offscreen, so visibility and geometry assertions are
    unaffected. Never run e2e with visible windows. A spec whose scenario has
    to show one (summoning Quick Look, a second instance or CLI delivery
    raising the main window, an ordinary launch) calls
    `skipUnlessWindowsMayShow` from `tests/e2e/Support/fixtures.ts` and skips on a Mac; it
    runs in Docker. `E2E_VISIBLE=1` lifts both, so set it only when the
    maintainer asks.

- **A spec that skips off macOS proves nothing.** `window-all-closed` quits the
  app on Linux, so "alive with no main window" is unreachable there and
  `tests/e2e/Modules/QuickLook/windowRecovery.spec.ts` guards itself with
  `test.skip(process.platform !== 'darwin', …)`; it needs real windows, so it
  also waits for `E2E_VISIBLE=1`. Verify those red→green by hand:
  `git stash push -- src/App/MainProcess/ && npm run build`, run, restore.

## Agent skills

### Issue tracker

GitHub Issues in `mindaugaskasp/diff-bro`, via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, each label named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `docs/glossary.md`, with decisions in each spec's Decisions table. See `docs/agents/domain.md`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- The graph is committed, and `.github/workflows/graph.yml` rebuilds it on every push to `main` (code only, no API cost). Never commit a change to `graphify-out/` from a branch: two branches that both rewrite `graph.json` cannot be merged. `graphify update .` is fine for local work; `git restore graphify-out` before committing.
- `graph.json` is rewritten whole on every build, so the large diff in the bot's commit is expected.
