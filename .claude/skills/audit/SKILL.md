---
name: audit
description: Pre-ship gate for a branch or PR — two subagents in parallel, one reading the diff against docs/standards.md and the eight hard security rules, one driving the real app for regressions and broken flows. Reports ranked findings; does not fix. Use for /audit, or before opening a PR or cutting a release.
---

# Audit

A **gate**, not a cleanup. `/audit` reports; `/validate` fixes. Running `/audit`
and shipping past a red finding is the failure this skill exists to prevent.

Two agents, launched in **one message** so they run in parallel. The split is
absolute:

- **Reviewer READS.** Diff, source, config. Runs nothing.
- **QA RUNS.** Builds, tests, launches the app. Reads only to explain a failure.

No overlap means no duplicated work and no two-agents-disagree report.

## 1. Scope

```sh
git branch --show-current
git diff --stat main...HEAD
git status --porcelain
```

`/audit` → current branch vs `main` + working tree + untracked.
`/audit <PR#>` → `gh pr diff <PR#>`, and say which PR in the report.
`/audit <path|glob>` → narrows both agents.

Empty diff → stop and say so. Never audit untouched files.

## 2. Launch both

Both `subagent_type: general-purpose`, both in the same message. Each starts
cold — the briefs below are self-contained on purpose. Paste the resolved scope
into each.

Wait for both. **Never write the report from one agent's findings while the
other is still running, and never predict what it will say.**

### Reviewer brief

> Review `<scope>` in the DiffBro repo (Electron + electron-vite + Vue 3 + Pinia
> + Monaco in strict TypeScript, offline-only desktop diff viewer). Read `docs/standards.md` first —
> it is the authority. **Read source at every call site; never infer from a
> filename, and never report a grep hit as a finding without opening the file.**
> Run nothing: a second agent owns execution.
>
> **The eight hard security rules** (docs/standards.md) — re-verify each one the
> diff could touch:
>
> 1. Offline guarantee — no network call anywhere; kill switch, CSP,
>    `sandbox: true`, `contextIsolation`, deny-all permissions and
>    `will-navigate` intact in **both** windows (`src/App/MainProcess/Security/`,
>    `Window/createWindow.ts`, `QuickLook/buildLauncher.ts`, the CSP `<meta>`
>    in `src/App/RendererProcess/index.html` and `quicklook.html`). Note that
>    `installNetworkKillSwitch` filters Chromium traffic only — a main-process
>    socket would be invisible to it, so check for one directly: `net`/`dgram`
>    only in `src/Modules/LAN/Infrastructure/`, `http`/`https`/`http2`/`tls`
>    nowhere.
> 2. New dependency → network audit + `npm audit` + version-pinned `allowScripts`
>    entry. Flag any new production dependency.
> 3. Renderer never imports Node or Electron: nothing under
>    `src/App/RendererProcess/`, `src/Modules/*/Renderer/`,
>    `src/Modules/*/renderer.ts` or `src/Shared/Ui/`; no module imports
>    Electron at all.
> 4. Keys never cross IPC: no `KeyMaterial` in a `Contract/` schema or channel.
> 5. Crypto invariants — audience bound in the signature **and** both AAD layers;
>    per-recipient wrap bound by `format ‖ fp ‖ audience`; retired keys
>    decrypt-only; rotation advisory with the predecessor key from the local
>    trust store; TTL ≤ 1 week with `MAX_TTL_MS` / `MAX_KEEP_HOURS` in step.
> 6. Untrusted input — size caps, shape validation, recomputed fingerprints;
>    every channel request parsed by its Zod schema in main.
> 7. Sandbox exits — `shell.openExternal`'s three callers (Report an Issue,
>    `src/Modules/Links`, the mail hand-off) still confirm and validate in main
>    (`buildIssueUrl.ts`, `isClaudeUrl.ts` / `isSafeExternalUrl.ts`,
>    `isSafeMailtoUrl.ts`); `showItemInFolder` / `openPath` paths still
>    computed in main; `clipboard:writeFile` still takes bytes and a name, never
>    a path; URL snippets still dropped from bundles (`bundleOf`,
>    `restoredDrafts`).
> 8. No `v-html` / `eval` / `new Function` / `innerHTML`; Zod only through
>    `src/Shared/Kernel/z.ts`.
>
> **Conventions** — only what the diff touches:
>
> - `.vue` ≤ 250 lines / template ≤ 120 / script ≤ 100, `<script setup
>   lang="ts">`; CSS `src`-linked from a `Styles/` folder
> - `.ts`: file ≤ 200 lines, function ≤ 30, ≤ 15 statements, params ≤ 3,
>   complexity ≤ 6, cognitive ≤ 8, depth ≤ 2; class ≤ 150 lines, ≤ 7 public
>   methods, ≤ 4 constructor dependencies. Lint holds these: look for a cap
>   raised or a rule disabled
> - a module imports no other module, no `App` and no Electron;
>   `App/MainProcess` reaches it through `index.ts`, `App/RendererProcess`
>   through `renderer.ts`, `App/WindowApi` through `Contract/`
> - a module's `Domain/` is pure — no Vue, stores or components, and exports
>   key IDs rather than calling `t()`; a composable imports no component
> - a channel is a `defineChannel` with a Zod request and a `resultSchema`
>   response; `ipcMain`/`ipcRenderer` only in
>   `src/App/MainProcess/startModules.ts` and `src/App/WindowApi/index.ts`;
>   module renderer code never names `window.api`
> - class role suffix fits its layer; naming vocabulary in
>   `eslint-rules/vocabulary.ts`; a vocabulary change needs maintainer sign-off
> - anything triggerable is a row in `src/App/RendererProcess/Command/`, not a
>   store action
> - new format → a `ComparisonAdapter` in
>   `src/App/RendererProcess/Comparison/adapterFor.ts`; new modal →
>   `DialogShell` + a `size`; new tool →
>   `src/Modules/TextTools/Domain/ToolRegistry/tools.ts` + `Tool*.vue`
> - new shortcut → **both** the native menu (`src/App/MainProcess/AppMenu/`) and
>   the in-app menu (`src/App/RendererProcess/AppMenu/`)
> - a folder under `src/` holds ≤ 40 files directly; no new `index.ts`
> - icons from `<AppIcon>`; a standalone Unicode glyph is a finding
> - control heights from `.btn` / `.btn-sm` / `.btn-icon` / `.ql-kbd`, never
>   padding + font-size; strips carry `.band`
> - depth roles + `--shadow-*`, never a hand-rolled `rgba()`
> - user-facing text in `src/Shared/I18n/en.json`; a sentence with markup is one
>   `<i18n-t>` message; syntax examples are not copy
> - prose comments are findings — narration, restatement, walls, or re-selling
>   the offline guarantee in code or UI copy
>
> **Ratchets** — a lowered floor or a widened allowance is a finding in itself:
> `scripts/lib/knownCycles.ts` and `scripts/lib/knipBaseline.ts` (both
> empty), `eslint-rules/castAllowlist.ts`, `eslint-rules/vocabulary.ts`,
> `scripts/lib/installWarnings.ts`, `scripts/lib/folderLimits.ts`, the 100%
> coverage floor in `vitest.config.ts` (any exclusion or `v8 ignore`),
> `check:rawtext` held at 0, and any `eslint-disable` or edit to
> `eslint.config.ts` / `eslint-rules/config/*` / `eslint.i18n.ts` / `.dependency-cruiser.ts`
> that loosens a rule. A `.js` file under `src/` or `tests/` is a finding.
>
> **Tests** — a bug fix with no failing-first test is a finding. Behaviour change
> in `src/Modules/Sharing`, `src/Modules/Vault`, a store or an adapter needs a
> test in the same change; crypto also needs tamper / wrong-key / expiry. A test
> sits at its subject's mirrored path; an edit to a frozen suite under
> `tests/Characterisation/` needs its own reason.
>
> Report each finding as: what is wrong · `file:line` · the concrete failure a
> user or attacker would hit, not a category · the fix. Rank data-loss and
> security first. Say explicitly which rules you verified clean — that list stops
> the next run re-treading them. If the diff touches no UI, say so rather than
> padding with visual checks.

### QA brief

> Functional sweep of the DiffBro app (Electron desktop diff viewer) for
> `<scope>`. You own everything that executes. Report what actually happened,
> with output quoted — never "should pass".
>
> **Gate first:**
>
> ```sh
> npm run check    # lint, types, architecture and the guards, tests at 100% coverage, build
> ```
>
> A failure here is the headline finding. Quote it and keep going — later steps
> still produce useful signal.
>
> **Then E2E. Platform decides how:**
>
> On **macOS host** (faster, and the only way to run the macOS-gated specs):
>
> ```sh
> npm run build
> env -u ELECTRON_RUN_AS_NODE npx playwright test tests/e2e/<path>.spec.ts
> ```
>
> `env -u ELECTRON_RUN_AS_NODE` is **not optional** — this shell exports it and
> Electron then silently runs as plain Node. The tell is `electron --version`
> printing a Node version, or `Process failed to launch!`. Add `E2E_WORKERS=1`
> for more than one spec: the display pool is X11-only and a second worker off
> Linux throws rather than share the system clipboard. Windows start hidden and
> Chromium renders offscreen; never run e2e with visible windows, and never run
> the dev server or the app against a real profile. Specs that must show a
> window (Quick Look, CLI, open-with, merge, a second instance) skip on a Mac
> through `skipUnlessWindowsMayShow`: they are Docker's, not the host's.
>
> On **Linux / for the full suite**: `make e2e` (builds and drives inside the
> running container). `make up` starts it; noVNC at
> <http://localhost:6080/vnc.html>.
>
> A failing run's artifacts are copied to a timestamped `e2e-failures/` folder —
> Playwright wipes `test-results/` at the start of the next run. Open one with
> `npx playwright show-trace e2e-failures/<stamp>/<test>/trace.zip`. **Never
> delete `test-results/` while chasing an intermittent.**
>
> A spec that skips off its platform proves nothing. `test.skip(…'darwin')`
> specs are unverified on Linux — list them as unverified rather than as passing.
>
> **Pick the specs by what the diff touches**, then add the flows downstream of
> it. 206 specs live in `tests/e2e/`, by module; the areas are: diff core and viewers ·
> tabs and session restore · snippets · saved-diff vault · sealed sharing and
> trusted keys · config backup/restore · Quick Look · CLI · text tools ·
> clipboard · image export · themes and appearance · i18n and locale. Run the
> touched areas fully, plus `tests/e2e/App/Boot/smoke.spec.ts` always.
>
> **If the diff touches `.vue`, a `Styles/` folder or `GlobalStyles/`:**
>
> ```sh
> make theme-sweep    # all 20 themes, computed colours off the live DOM
> ```
>
> A new surface needs an entry in `SURFACES` — its absence is a finding. Eight of
> the 20 themes are light-ground; `contrast`, `beacon` and `volcano` carry hard
> keylines; `matrix` / `nyan` / `neon` halo any accent glow.
>
> **Regression judgement, not just green ticks.** For each flow the diff could
> reach, state whether you exercised it and what you saw. A flow you could not
> reach is an unverified area — name it. Ranked by user impact: data loss first
> (a diff, snippet or key that cannot be read back), then broken flows, then
> visual defects.

## 3. Synthesise

Merge, de-duplicate, rank once across both. A finding both agents reached from
different directions is stronger, not duplicated — say so.

Report:

- **Ship / do not ship**, stated first, one line, with the reason.
- **Blocking** — data loss, security, a broken primary flow, `npm run check`
  red.
- **Should fix before merge** — convention breaks, missing tests, unverified UI.
- **Verified clean** — what each agent checked and found sound.
- **Unverified** — platform-skipped specs, flows not reachable, anything the
  agents could not exercise. An honest gap here is worth more than a clean
  report that hid it.

Every finding carries `file:line` and a concrete failure. A category name is not
a finding.

Close by naming what to hand to `/validate`. Do not fix anything here — a gate
that edits the thing it is measuring is no longer a gate.
