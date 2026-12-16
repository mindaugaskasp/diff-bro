# Converting an e2e spec (#298)

The pattern, set by `tests/e2e/Modules/QuickLook/compact.spec.ts` and `tests/e2e/Support/`.

## Where it goes (D1, D2)

- `e2e/<name>.spec.mjs` → `tests/e2e/<Area>/<Folder>/<flow>.spec.ts`, then `git rm` the old file.
- `<Area>/<Folder>` names a folder that exists in `src/`:
  - `Modules/<Module>/` — a module under `src/Modules/` (`QuickLook`, `Snippets`, `Comparison`, …).
  - `App/<Concern>/` — a concern folder under `src/App/MainProcess/`, `src/App/RendererProcess/` or `src/App/WindowApi/` (`Boot`, `Window`, `Security`, `Locale`, `Editor`, `Sidebar`, `Toolbar`, …).
  - `Shared/<Path>/` — under `src/Shared/` (`Ui/Dialog`, `Ui/Tooltip`, `Ui/GlobalStyles`, `Ipc`, …).
- A spec that crosses modules sits with the module whose behaviour it asserts.
- The name is camelCase for the flow, without the folder's word: `quick-look-draft` → `Modules/QuickLook/draft.spec.ts`, `snippet-file` → `Modules/Snippets/file.spec.ts`, `diff` → `Modules/Comparison/diff.spec.ts`. Two specs may not collide in one folder.
- A timing budget (`perf-*`) becomes `<flow>.perf.spec.ts` in its module's folder (`perf-quicklook-resize` → `Modules/QuickLook/resize.perf.spec.ts`). Keep its `E2E_PERF` skip.

## Imports

- `./fixtures.mjs` → `../../Support/fixtures.ts` (depth by folder: `Modules/X/` is two levels below `tests/e2e/`; `Shared/Ui/X/` is three).
- The other helpers likewise: `Support/{workerEnv,perfBudget,monaco,onboardingTour,lanPeers,runnerPrograms,toolFill,dialogOpeners}.ts`.
- `../scripts/lib/<x>.mjs` → `../../../../scripts/lib/<camelCaseName>.ts` (the scripts were renamed camelCase; check the file exists).
- Relative imports carry the `.ts` extension. Types come with `import type`.

## Renamed in Support (update every use)

| was | now |
| --- | --- |
| `freshUserDataDir()` | `freshProfileDir()` |
| fixture `userDataDir` | fixture `profileDir` |
| `test.use({ tips: true })`, `freshUserDataDir({ tips: true })` | `{ isFreshInstall: true }` |
| `page.electronApp` | `electronAppOf(page)` |
| `writeLargePair()` | `largePairOnDisk()` |
| `fakeProgram(...).wasRun()` | `.hasRun()` |
| `measureFill(...).scrolls` | `.isScrolling` |

Nothing else in Support changed its API. Do not edit `tests/e2e/Support/` — if a spec needs a helper changed, stop and report it. A helper used only by your specs may live beside them (`Modules/Snippets/snippetDocs.ts`).

## Rules (D4: the same as `tests/`)

- Strict TypeScript, an explicit return type on every function, no `any`, no `as` (no new cast-allowlist entries), no `!`.
- The naming vocabulary (`eslint-rules/vocabulary.ts`): no `data`, `info`, `item`/`value`/`list`/`result` as a whole or leading name, no names under three characters but the idioms, booleans read as questions (`is`/`has`/…), a function named `read*`/`write*`/`load*` returns a Promise.
- Electron exports destructured in `app.evaluate(({ BrowserWindow }) => …)` may stay PascalCase (an e2e-only allowance).
- A global stashed in the page or main (`window.__eased`) goes through `Reflect.set(window, '__eased', …)` / `Reflect.get(window, '__eased')`; type what comes back as `unknown` and narrow it.
- `locator.boundingBox()` returns `null` off screen: narrow it (throw a named error), never `!`.
- Behaviour does not change: the same test titles, the same steps, the same assertions. Only types, names and paths move.
- Comments: one terse line where there is a real "why"; drop narration (CLAUDE.md).

## Check your files (never run e2e, never launch the app, never touch Docker)

```sh
source ~/.nvm/nvm.sh >/dev/null 2>&1; nvm use 24 >/dev/null 2>&1
npx prettier --write <your files>
npx eslint --max-warnings 0 <your files>
npx oxlint -c .oxlintrc.json --deny-warnings <your files>
npx vue-tsc -b tsconfig.e2e.json 2>&1 | grep '<your folder>'   # other groups work in parallel; read only your lines
```
