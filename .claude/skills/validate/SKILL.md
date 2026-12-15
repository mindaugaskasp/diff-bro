---
name: validate
description: Audit the current change against DiffBro's engineering standards — sweep prose comments out of the diff, check it against docs/standards.md conventions, re-verify the eight hard security rules, then FIX everything found and prune quality-audit.md to what is still wrong. Use for /validate, or before declaring a feature done.
---

# Validate

Audits **the change**, not the repo. **Everything found gets FIXED in this
change** — comments, conventions, security, the lot. `quality-audit.md` is the
working record of that, not a backlog: a finding written there is one being
fixed now. Minor is not a licence to ship; low severity describes impact, not
permission.

## Scope

```sh
git status --porcelain
git diff --stat main...HEAD
git diff --stat
```

Whole change by default: `main...HEAD` + working tree + untracked.
`/validate <path|glob>` narrows; `/validate staged` uses `--cached`. Never
audit untouched files — say so instead of padding the report.

## Pass 1 — prose comments (fix)

```sh
git diff -U0 main...HEAD -- src e2e tests scripts eslint-rules | grep -nE '^\+.*(//|/\*|\*/|<!--|#)'
git diff -U0 -- src e2e tests scripts eslint-rules | grep -nE '^\+.*(//|/\*|\*/|<!--|#)'
```

Untracked files have no diff — read them whole.

**Delete or shrink** a comment that: narrates the next line · restates a name ·
runs past one line without a real "why" · describes an approach the code no
longer takes · is a block/wall header · re-sells the offline guarantee (code or
UI copy).

**Keep**, one terse line: a security invariant, a non-obvious gotcha, a "why not
the obvious thing". Needs two lines? The code needs better names — file that as
a finding instead.

Apply directly, then `npx prettier --write` on **touched files only**, never
repo-wide `npm run format`. Pre-existing headers in `scripts/`,
`eslint.config.mjs` and `eslint.typescript.mjs` are out of scope unless this
change touched them.

## Pass 2 — conventions (report)

Only what the change touches. Read `docs/standards.md` before calling a rule
violated.

**Structure**

- `.ts`: file ≤ 200 lines, function ≤ 30, ≤ 15 statements, params ≤ 3,
  `complexity` ≤ 6, cognitive ≤ 8, `max-depth` ≤ 2; class ≤ 150 lines, ≤ 7
  public methods, ≤ 4 constructor dependencies — lint holds these, so a finding
  here is a cap raised or a rule disabled
- `.vue` ≤ 250 / template ≤ 120 / script ≤ 100; `<script setup lang="ts">`;
  CSS `src`-linked from a `Styles/` folder, never inline
- new code sits in a module layer, `src/App/` or `src/Shared/`; a module
  imports no other module, no `App` and no Electron; `App/MainProcess` reaches
  a module through `index.ts`, `App/RendererProcess` through `renderer.ts`
- a module's `Domain/` imports no Vue, store or component and calls no `t()`;
  a composable imports no component
- a channel is a `defineChannel` in the module's `Contract/` with a Zod request
  and a `resultSchema` response, answered by a `route` in `Infrastructure/`;
  `ipcMain`/`ipcRenderer` only in `src/App/MainProcess/startModules.ts` and
  `src/App/WindowApi/index.ts`
- module renderer code never names `window.api`: it takes a typed client and
  ports as props or factory arguments, from `src/App/RendererProcess/`
- class role suffix fits its layer; a suffix-less Domain class is a term in
  `docs/glossary.md`; no new `as` cast outside `eslint-rules/castAllowlist.ts`
- new format → a `ComparisonAdapter` listed in
  `src/App/RendererProcess/Comparison/adapterFor.ts`, never a special case in
  `DiffViewer`
- new modal → `DialogShell` + a `size` (small, medium, large, huge); new tool →
  `src/Modules/TextTools/Domain/ToolRegistry/tools.ts` + `Tool*.vue`
- anything triggerable → a row in `src/App/RendererProcess/Command/`, not a
  new store action
- new shortcut → **both** the native menu's section in
  `src/App/MainProcess/AppMenu/` and the in-app menu's in
  `src/App/RendererProcess/AppMenu/`; `CmdOrCtrl` in accelerators, `MOD` in
  labels
- a folder under `src/` holds ≤ 40 files directly; no new `index.ts`

**Visual** — only if `.vue`, a `Styles/` folder or `GlobalStyles/` changed

- icons from `<AppIcon>` / `src/Shared/Ui/Icons/`; a standalone Unicode glyph is a finding,
  glyphs as prose are fine
- control heights via `.btn` / `.btn-sm` / `.btn-icon` / `.ql-kbd`, never
  padding + font-size
- strips carry `.band`, shared rows `.band-row`; no faked alignment via padding
- surfaces use depth roles + `--shadow-*`, never hand-rolled `rgba()`
- a class two components need belongs in `ui.css`
- **all 20 themes**, values parsed from `themes.css`, never guessed. 8 are
  light-ground; `contrast` `#111111`, `beacon` `#e0e0e0` and `volcano` carry
  hard keylines; `matrix`/`nyan`/`neon` halo any accent glow. One-theme
  validation is an unfinished change — say so.

**Tests**

- a fix with no test is a finding; the remedy is to write it, watch it fail
  against the reverted fix, restore
- test lives at its subject's mirrored path (`tests/Modules/…`, `tests/App/…`);
  a frozen suite under `tests/Characterisation/` is not edited to make a change
  pass
- event logic pulled into a composable and tested there; layout invariants
  encoded as a shared class/token and checked in Docker or e2e
- behaviour change in `src/Modules/Sharing`, `src/Modules/Vault`, a store or
  an adapter → test in the same change; crypto also needs tamper / wrong-key /
  expiry
- coverage is 100% over `src/`; an exclusion, a `v8 ignore` or a lowered floor
  is a finding, and a fallback no test reaches is restructured
- a component is tested by mounting it (`tests/Shared/Ui/mountComponent.ts`)

## Pass 3 — security (report)

Read the source at each call site; never infer from filenames.

1. **Offline** — no network call; kill switch, CSP, `sandbox`,
   `contextIsolation`, deny-all permissions, `will-navigate` intact in **both**
   windows (`src/App/MainProcess/Security/`, `src/App/MainProcess/Window/`,
   `src/App/MainProcess/QuickLook/`, the CSP `<meta>` in both pages under
   `src/App/RendererProcess/`); no `net`/`dgram` outside
   `src/Modules/LAN/Infrastructure/`, no `http`/`https`/`http2`/`tls` anywhere
2. **Dependencies** — network audit + `npm audit` + pinned `allowScripts` entry
3. **Renderer/main** — no Node/Electron import in `src/App/RendererProcess/`,
   `src/Modules/*/Renderer/`, `src/Modules/*/renderer.ts` or `src/Shared/Ui/`
4. **Keys never cross IPC** — no `KeyMaterial` in a `Contract/`
5. **Crypto** — audience bound in the signature _and_ both AAD layers;
   per-recipient wrap bound by `format ‖ fp ‖ audience`; retired keys
   decrypt-only; rotation advisory, predecessor key from the local trust store;
   TTL ≤ 1 week both sides (`MAX_TTL_MS` / `MAX_KEEP_HOURS` in step)
6. **Untrusted input** — size caps, shape validation, recomputed fingerprints
7. **Sandbox exits** — `shell.openExternal` still has three callers (Report an
   Issue, `src/Modules/Links`, the mail hand-off), each confirming and each
   validated in main (`buildIssueUrl.ts`, `isClaudeUrl.ts` /
   `isSafeExternalUrl.ts`, `isSafeMailtoUrl.ts`); `showItemInFolder` /
   `openPath` paths computed in main; URL snippets still dropped from bundles
   (`bundleOf`, `restoredDrafts`)
8. **No injection sinks** — no `v-html` / `eval` / `new Function` / `innerHTML`;
   Zod only through `src/Shared/Kernel/z.ts`, never `zod/compile`

```sh
grep -rnE "v-html|innerHTML|new Function|eval\(|openExternal|fetch\(|XMLHttpRequest" src/
grep -rnE "from '(electron|node:|fs|path|crypto|child_process|os|net|http|https)'" src/App/RendererProcess/ src/Modules/*/Renderer/ src/Modules/*/renderer.ts src/Shared/Ui/
grep -rnE "from 'electron'" src/Modules/ src/Shared/
grep -rnE "ipcMain\.|ipcRenderer\." src/ | grep -vE "src/App/MainProcess/startModules.ts|src/App/WindowApi/index.ts"
```

Grep starts the check, it doesn't finish it. Rules found sound go in **Verified
clean** — that list stops the next run re-treading them.

## Pass 4 — gate

```sh
npm run check
```

Report the real result; a failure is the headline finding, output quoted, never
"should pass". For UI changes, note whether it was seen running (Docker /
`make e2e`) — unverified visual work is a finding, not a footnote.

## Pass 5 — quality-audit.md

Read the existing file first. It opens with a statement of its own purpose —
keep that, and keep to it.

- Write each finding down as you go, then **fix it**, then **prune the entry**.
- What remains at the end is what is still wrong. If that is not empty, the
  change is not done.
- Only two things may be left standing, and each must say which it is: something
  outside this repo's control (with the evidence), or something the **user**
  chose to defer (in their words, with the reason).
- Never delete a finding to make the file look better — delete it because it is
  fixed, and say where (`git log`, the spec) it went.

Each finding: what is wrong · `file:line` · the concrete failure, not a
category · the fix · how it is guarded. Severity order — data loss / security,
behaviour, lower priority. Close with which passes ran clean, what
`npm run check` returned, and anything left unaudited.

## Fixes

**Fix everything you find, in this change.** A bug fix starts with the failing
test — red, then green, every time.

Where a finding has more than one right fix, say which you took and why in the
audit entry before you prune it; that is the record, not a reason to defer. The
only findings that survive the run are the two exceptions in Pass 5, and a
"minor" or "cosmetic" label is neither of them.
