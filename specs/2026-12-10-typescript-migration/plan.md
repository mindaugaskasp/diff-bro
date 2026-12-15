# TypeScript migration, class-based modules and enforced design gates

|              |                                                                                                                                                                                                                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Status**   | approved 2026-12-10 — Iterations 0 to 18 done; checkpoint held 2026-12-11; Iteration 18 (`Shared/Ui` and remaining composables) is on `refactor/ts-shared-ui`, stacked on `refactor/ts-quicklook-onboarding`, local only                                                                                                                                                  |
| **Progress** | 22 / 22 iterations, final close-out left — Iteration 19 closed 2026-12-13 (`make e2e` 834 passed, 4 skipped; theme sweep clean); Iterations 22 and 21 closed 2026-12-14 (make e2e 834 passed; theme sweep clean; coverage 100% over src); next is the final close-out (D64), then the merge and v0.23.0 (D73). e2e and the theme sweep run once per iteration, at its end |
| **Branch**   | `improvement/typescript-migration` — integration branch (D28)                                                                                                                                                                                                                                                                                                             |
| **Started**  | 2026-12-10                                                                                                                                                                                                                                                                                                                                                                |
| **Release**  | one tag, cut at close-out (Decision D27)                                                                                                                                                                                                                                                                                                                                  |
| **Issue**    | [#291](https://github.com/mindaugaskasp/diff-bro/issues/291)                                                                                                                                                                                                                                                                                                              |

## How an agent uses this file

1. Read **Decisions**, **Target architecture**, **Gates** and **The module loop**
   once. They bind every iteration.
2. Find the first iteration in **Iterations** whose box is unticked. Work only
   that one. Do not start the next iteration in the same session.
3. Inside a module iteration, follow **The module loop** step by step and tick
   each step in the iteration's checklist as it is finished.
4. An iteration is finished when every line of its **Exit** list is true. Then
   update **Progress** above and stop.
5. Anything marked **VERIFY** is a fact this plan could not confirm at writing
   time (a tool's current version or capability). Check it before relying on
   it, and write what you found into **Findings** at the bottom.
6. Never raise a number in a baseline, lower a floor, or add a rule exemption
   to finish an iteration. If a gate cannot be met, stop and report.

All of `docs/standards.md` stays in force throughout, including the eight hard
security rules, bug-fix red→green, the 20-theme check for any visual change and
"never `git commit` unless asked".

## Problem

DiffBro is 54,629 lines of untyped JavaScript in `src/` (492 `.js`, 205 `.vue`)
and 47,890 lines of JavaScript tests. Types exist only as JSDoc in 338 files and
a 583-line `types.js`; nothing checks them. Naming rules in `standards.md` are
"checked in review", which means an agent can name a predicate `skipped` and
nothing fails. `src/main` is 147 files in one directory with five classes in
total, so there is no structural place for a boundary to be enforced.

## Solution

Convert `src/` and `tests/` to strict TypeScript, restructure `src/` into
isolated feature modules built from classes behind interfaces, validate every
boundary with a schema, and move every design rule that can be mechanised out
of review and into a failing build.

| option considered                         | why not                                                              |
| ----------------------------------------- | -------------------------------------------------------------------- |
| Big-bang conversion                       | No point at which behaviour is proven; rejected in grilling (Q2).    |
| Types only, keep the functional structure | Maintainer chose a move to OOP (Q4).                                 |
| Type first, restructure in a second pass  | Maintainer chose one conversion per module (Q16).                    |
| Biome as the second linter                | It would also replace Prettier; oxlint chosen (Q18).                 |
| A DI container                            | A production dependency that hides the graph the linter reads (Q13). |
| Valibot                                   | Zod 4 chosen; agents write it more reliably (Q19).                   |
| JS tests against typed classes            | A typed class gets a typed test (Q29).                               |

## Decisions

Settled with the maintainer on 2026-12-10. A change to any of these needs the
maintainer's sign-off and an edit to this table.

| #   | decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Scope is `src/` and `tests/`. `e2e/` and `scripts/` stay JavaScript; converting them is a named follow-up outside the done criteria.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D2  | Incremental, module by module. Any change that touches a `.js` file under `src/` converts that file's module unit under the module loop.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D3  | Maximum strictness from a file's first day as `.ts`; never loosened per file.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D4  | The code moves to OOP: classes behind interfaces.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D5  | Naming is enforced at level (c): casing and prefixes, the three `standards.md` naming rules made type-aware, and a banned vocabulary for identifiers and filenames, with a glossary-backed allowlist. Delivered as an in-repo ESLint plugin with its own tests.                                                                                                                                                                                                                                                                                                                                                               |
| D6  | ESLint stays the main linter. oxlint is added as a fast first pass; `eslint-plugin-oxlint` switches off the overlap. Prettier stays the formatter.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D7  | New dev dependencies are approved in principle; each is audited (network, install scripts, `npm audit`) in the iteration that adds it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D8  | Zod 4 is the schema library — one new production dependency, subject to the audit in Iteration 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D9  | Limits are tightened (see Gates).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D10 | Features are frozen until the migration is done. Bug fixes, security fixes and Renovate updates may merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D11 | Plan lives here; a GitHub issue is opened on approval; the artifact is the readable overview.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D12 | Classes everywhere outside the Vue surface. `.vue` stays `<script setup lang="ts">`; composables stay `useX()` functions; Pinia stores stay `defineStore` but are thin — state plus delegation to injected domain classes.                                                                                                                                                                                                                                                                                                                                                                                                    |
| D13 | Constructor injection against interfaces, wired by hand in one composition root per process. No container, no decorators. Electron, `fs`, `crypto`, `child_process` are reached only through port interfaces.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D14 | Class rules: one class per file, file named after the class; no inheritance except from an `abstract` base or `Error`, depth 1; no static-only classes; explicit `public`/`private` on every member; `readonly` unless reassigned; no public mutable fields; no `I` or `Impl`.                                                                                                                                                                                                                                                                                                                                                |
| D15 | Class names end in a role suffix from a closed vocabulary tied to a directory (see Naming). The vocabulary lives in one config file; changing it needs maintainer sign-off.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D16 | One conversion per module: characterisation tests first (negative cases first), then TypeScript and the class restructure together.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D17 | Crypto cores are fully restructured like any other module. Behavioural tests are the safety net, written before the refactor, negative tests first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D18 | Mutation testing (StrykerJS) proves the characterisation suite guards: 80% for main-process cores, 90% for sealing and vault crypto. Run per module, not in `npm run check`.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D19 | Errors: domain classes throw typed `Error` subclasses; anything crossing IPC returns a discriminated `Result<T, E>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D20 | Gates run in git hooks before CI: `pre-commit` (oxlint, ESLint, Prettier on staged files) and `pre-push` (`tsc`, `vue-tsc`, architecture check, unit tests). No Claude Code edit-time hook.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D21 | Source moves to `src/Modules/<Name>/`. A module is the whole feature across main, preload contract and renderer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| D22 | Modules are isolated. No module imports another, not even through its `index.ts`. Anything two modules need is an interface in `src/Shared/`, implemented by one module and wired in a composition root.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D23 | Beside `Modules/`: `src/App/` (entry points and composition roots; the only place that may import several modules) and `src/Shared/`. `Shared` imports no module; a module never imports `App`.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D24 | PascalCase for every directory under `src/` and every file exporting a class, type or component; camelCase only for a file exporting a function. Lint holds filename to export.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| D25 | `tests/` mirrors `src/`. A source class with no test at the mirrored path fails a structure check. Tests get the strict compiler flags and naming rules; they are exempt from size and statement caps.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D26 | Two kinds of test per module: a characterisation suite against the boundary that does not change, written first and frozen through the refactor; and new typed unit tests for the new classes, replacing the old internal unit tests.                                                                                                                                                                                                                                                                                                                                                                                         |
| D27 | No release during the migration. One release at close-out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| D28 | The migration lives on the long-lived integration branch `improvement/typescript-migration`. Each iteration is a git-spice stack merged into it. `main` stays releasable for a bug or security fix and is merged into the branch after every fix. The branch merges to `main` once, at close-out.                                                                                                                                                                                                                                                                                                                             |
| D29 | `allowJs: true`, `checkJs: false`. Existing JavaScript is not type-checked first, because D16 rewrites every file. Progress is the shrink-only list of remaining `.js` files.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D30 | `enum` is banned (a union of string literals or an `as const` object instead). Constructor parameter properties (`private readonly vault: VaultRepository`) are allowed, so `erasableSyntaxOnly` stays off.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D31 | `value`, `item`, `list` and `result` stay on the banned-word list through the pilot and are decided at the checkpoint with real examples.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D32 | Golden crypto fixtures are committed under `tests/data/golden/`. The `standards.md` rule that only `config-v1.json` and `config-v2.json` belong in `tests/data/` is amended in Iteration 11.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D33 | The first module converted is a pilot (`Spreadsheet`), followed by a limits and vocabulary checkpoint with the maintainer. D9's numbers were agreed "for now".                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D34 | Stateless pure functions stay exported functions (D14 bans static-only classes), each in a file named after the function.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| D35 | Legacy `src/shared` and `tests/shared` are renamed `shared-legacy` at the start of Iteration 1, before `src/Shared` exists: on a case-insensitive disk the two names are one directory. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D36 | An unused parameter is named with a leading underscore, and only an unused one: `noUnusedParameters` accepts nothing else. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D37 | The identifier minimum stays 3, with an allowlist of idioms (`id`, `ok`, `t`, `z`, `fs`, `a`, `b`) beside `i`, `j`, `x`, `y`. Reviewed at the pilot checkpoint. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D38 | The word lists Iteration 0 added to `vocabulary.ts` are approved as the starting vocabulary and tuned at the pilot checkpoint. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D39 | `Result<TValue, TError>` is `{ ok: true, value } \| { ok: false, error }`, the words the existing handlers already use. Two written exceptions carry it: `ok` as a boolean property name, and `value` as a member of `Result` only. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                       |
| D40 | A characterisation suite asserts **outcomes, not response shapes**: every response is read through one helper that reduces it to "succeeded with these fields" or "failed with this code", and understands both the legacy shape and `Result`. That is what lets D19 make the wire shape uniform while D26 keeps the suite frozen. The same helper adapts the request, because D41 changes its shape too. Persisted bytes and error codes are still pinned exactly. Settled 2026-12-10.                                                                                                                                       |
| D41 | A channel takes **one request object** (`z.object`), not the positional arguments today's handlers take. Call sites and the wire payload change as each module converts. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D42 | Channel definitions, and so Zod, are bundled into the sandboxed preload (`externalizeDepsPlugin({ exclude: ['zod'] })`). The preload forwards and does not validate; main validates. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D43 | `Shared/Ipc` never imports Electron. `App` injects `ipcMain` and `ipcRenderer` through small interfaces, and tests use in-memory fakes. The rule "`ipcMain.handle` appears only in `Shared/Ipc`" therefore reads "only in `App/Main`'s adapter". Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                          |
| D44 | A port is added to `src/Shared/Ports` with its first consumer, in the module iteration that needs it, shaped by a real caller and covered by a fake in that module's tests. Iteration 1 commits none: knip and dependency-cruiser both reject an interface nothing uses. The renderer composition root arrives the same way, with the first renderer code that needs it. Settled 2026-12-10.                                                                                                                                                                                                                                  |
| D45 | The program-running port is `ProgramRunner`, not `ProcessRunner`: `process` stays a banned word. Settled 2026-12-10.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| D46 | `module-map.md` is signed off. The maintainer delegated the file-by-file review on 2026-12-10 and asked for standard practice, so three rules settle what the import graph cannot: a file that draws on four or more modules is the app shell and goes to `App/Renderer`; generic code several modules import goes to `Shared`; a file that couples two or three modules goes to the one it uses most, and the other dependency is inverted when that module converts (a port in `Shared/Ports`, a prop or slot, or a command). Each module's iteration may move a file the map placed wrongly, and says so in its Findings.  |
| D47 | Nothing is pushed and no PR is opened until the whole migration is done. Each iteration is committed locally, on a branch stacked on the one before. This replaces D28's "each iteration is a git-spice stack merged into it". Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                                                            |
| D48 | Checkpoint, 2026-12-11. `class-methods-use-this` ignores a class that implements an interface, so a stateless adapter is a class behind its port. The pilot's two adapters were converted: `FflateArchiveAdapter` behind `ArchiveInflater`, `SaxenXmlAdapter` behind `XmlScanner`.                                                                                                                                                                                                                                                                                                                                            |
| D49 | Checkpoint, 2026-12-11. `Builder` joins the role suffixes, for `Domain` and `Application`: an object that accumulates and then answers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D50 | Checkpoint, 2026-12-11. `npm run check:case` fails on two tracked paths that differ only in letter case.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| D51 | Checkpoint, 2026-12-11. Everything else stands: complexity 6 (it counts `??` and `?.`), the boolean-prefix rule with no exception for a wire format (a format is a Zod schema with a mapper at each edge), and every naming rule in tests. From here the numbers only go down.                                                                                                                                                                                                                                                                                                                                                |
| D52 | The message catalogue (`en.json`, `en-XA.json`, the translator and the locale helpers) moves to `src/Shared/I18n` in Iteration 3, slice C, ahead of Shared's own iteration: module code needs `t()` and may import nothing legacy. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                                                        |
| D53 | `ToolEpoch.vue` and `ToolLines.vue` are `TextTools` components, and `utils/lines.js` is its Domain: every tool panel lives in one module. `ToolEpoch` reads the colour scheme from the document's `data-theme` alone. This corrects `module-map.md`, which had placed them in `Settings` and `Comparison`. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                |
| D54 | A module's store reaches persistence through a port in `Shared/Ports`, provided by the `App/Renderer` composition root over the legacy `persist.js`, which stays legacy until `Vault` and `Settings` convert. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                                                                             |
| D55 | Module renderer code never names `window.api`. Another module's capability is an injected port (`Shared/Ports`); a module's own channels are a typed client built from its `Contract`. Both are provided by the `App/Renderer` composition root. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                                          |
| D56 | **No provide/inject.** A module's component or store receives a port explicitly: a component as a typed prop, a store through a factory that takes its ports. This replaces the provide/inject pattern this plan named for the renderer; it is what makes D55's ports reach module code. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                  |
| D57 | One prop per capability: a component declares exactly what it uses (`copyText` on the panels that copy, `hashText` and `hashFile` on `ToolHash`, `runCommand` on `ToolTiles`). No bundled ports prop, so a component cannot reach what it does not declare. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                               |
| D58 | A module's store is created once, by the composition root, from the module's factory (`createToolsStore(storage)`). Hosts pass the store instance to the module's components as a prop; nothing inside a module holds a singleton. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                                                                                        |
| D59 | The renderer's composition root is TypeScript under `src/App/Renderer`. It builds each composed piece once at import and exports it; legacy hosts import from it and pass props down. It is the one place that may hold these singletons and import legacy code, until Iteration 19 types the shell. Settled 2026-12-11.                                                                                                                                                                                                                                                                                                      |
| D60 | The dialog shell (`BaseDialog`, renamed `DialogShell`), `SettingToggle` and the dialog-resize helpers move to `src/Shared/Ui` in Iteration 5, ahead of Shared's own iteration: a module dialog may import nothing legacy, and every later module with a dialog needs the shell. "Maximized" is an explicit prop on the two resizable callers; the only shared state is a count of open dialogs, which the UI store reads. Chosen by the maintainer over the shell as a prop, a body-only module component, and leaving dialogs legacy. Settled 2026-12-11.                                                                    |
| D61 | `App/Preload` is renamed `App/WindowApi`, after the `window.api` it builds; the renderer's `Bridge` type becomes `WindowApi`. "Preload" stays only where Electron names it (`webPreferences.preload`, `tsconfig.preload.json`, the build entry). Done in Iteration 22. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                  |
| D62 | `App/Main` is renamed `App/MainProcess`, after Electron's main process. Done in Iteration 22. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| D63 | `App/Renderer` is renamed `App/RendererProcess`, symmetric with `App/MainProcess`: the two Electron processes named plainly, `App/WindowApi` between them. Not `Ui`: `Shared/Ui` is the design system, the folder holds stores, the command registry and persistence as well as components, and each module's `Renderer/` layer and `renderer.ts` surface keep pairing with it by name. Done in Iteration 22. Settled 2026-12-13 by the maintainer.                                                                                                                                                                           |
| D64 | Iteration 20 is split. Its mechanical close-out runs now (`allowJs` off, the empty ratchets and dead lint branches gone, knip and dependency-cruiser clean); Iteration 22 follows, then 21; the docs rewrite, full verification, `/audit` and the single release run once, last, after both. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                            |
| D65 | The App shell and every regrouped layer are grouped by concern; a concern that is a module is named after it (`QuickLook/`, `ErrorLog/`, `Vault/`…), a shell-only concern gets its own name (`Boot/`, `Window/`, `Security/`), and the same names recur across the processes. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                           |
| D66 | A concern folder may hold a single file; every file lives under its concern's folder. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| D67 | Iteration 22's scope: `App/MainProcess`, `App/WindowApi`, `App/RendererProcess`, `Shared/Ui`, and every layer holding more than 40 files directly, grouped by concern inside the layer; smaller layers stay flat. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                       |
| D68 | Folders are PascalCase singular concern nouns, module names verbatim, plural only for a set of like things (`Styles/`, `Components/`). Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| D69 | No new `index.ts`: a file is imported by its own path, and module surfaces stay the only barrels. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D70 | `npm run check` fails when a folder under `src/` holds more than 40 files directly, or when an `App/*` root holds a file beyond the ones the sign-off names. No import rules between concern folders inside one process. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                |
| D71 | A concern folder with components keeps its own `Styles/`; the style and theme guards find them at any depth, shown to read the same stylesheets before and after. Settled 2026-12-13 by the maintainer.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D72 | The regrouped tree is signed off (review page https://claude.ai/artifact/TodnmEmW1XLSgcduo6Rexm): `App/MainProcess`'s root keeps `main.ts`, `composeMain.ts` and `startModules.ts`, the legacy lender going to `Legacy/`; `App/WindowApi` gets a folder per module plus `Channel/`, its root keeping `index.ts`, `composeWindowApi.ts` and `composePreload.ts`; `App/RendererProcess`'s root keeps the two pages, their two entries, `App.vue` and its stylesheet; TextTools has one concern per tool in Domain and Renderer alike; `Onboarding/Domain`, at exactly 40, is grouped too. Settled 2026-12-13 by the maintainer. |
| D73 | The migration reaches `main` once, after Iterations 22 and 21 and the final close-out: `origin/main` merged in, the branch pushed, one PR into `main` merged on green CI (ubuntu and windows), its merge commit tagged `v0.23.0`, which starts the release workflow; then a new issue to convert `e2e/` and `scripts/` (D1's follow-up). Replaces D28's merge wording and keeps D27's single release. Settled 2026-12-14 by the maintainer.                                                                                                                                                                                   |
| D74 | Iteration 21 reaches 100% through unit and component tests; `npm run check` stays the one gate. Components mount with plain Vue in jsdom, as tests already do, so no new dependency. e2e coverage is counted only if a named residue proves unreachable by units, decided then with the audit rule 2 asks for. Settled 2026-12-14 by the maintainer.                                                                                                                                                                                                                                                                          |
| D75 | `ResultSchema` joins the vocabulary's banned-segment and banned-member exceptions beside `Result`, as the zod schema of a channel's Result answer: an amendment to D39, signed off by the maintainer 2026-12-15.                                                                                                                                                                                                                                                                                                                                                                                                              |

## Target architecture

```
src/
  App/
    Main/         index.ts, CompositionRoot.ts, window and menu shell
    Preload/      index.ts — builds window.api from every module's Contract
    Renderer/     main.ts, quicklook.ts, CompositionRoot.ts, App.vue
  Shared/
    Kernel/       Result.ts, DomainError.ts, branded ids, assertNever.ts
    Ports/        interfaces two or more modules need (Clock, FileSystem, Logger, …)
    Ipc/          IpcChannel type, defineChannel(), the handler registrar
    I18n/         catalogue, en.json, en-XA.json
    Ui/           BaseDialog, AppIcon, design-system components, styles/
  Modules/
    <Name>/
      Domain/           pure classes and value objects; no I/O
      Application/      services that orchestrate Domain through ports (main only)
      Infrastructure/   gateways implementing ports; IPC handlers (main only)
      Contract/         Zod schemas + channel definitions (all processes)
      Renderer/         store, Components/, composables, Styles/
      index.ts          main-side surface, imported only by App/Main
      renderer.ts       renderer-side surface, imported only by App/Renderer
tests/
  Modules/<Name>/…      mirrors src/
  Characterisation/<Name>/…   frozen boundary suites (D26)
```

### Import rules (enforced by dependency-cruiser, Iteration 0)

| from                       | may import                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Modules/X/Domain`         | `Modules/X/Domain`, `Shared/Kernel`. Nothing else, no npm package but Zod types                                                        |
| `Modules/X/Contract`       | `Modules/X/Domain`, `Shared/Kernel`, `Shared/Ipc`, `zod`                                                                               |
| `Modules/X/Application`    | `X/Domain`, `X/Contract`, `Shared/Kernel`, `Shared/Ports`                                                                              |
| `Modules/X/Infrastructure` | `X/*` except `Renderer`, `Shared/*` except `Ui`, `electron`, `node:*`, and the npm packages named for `X` in `.dependency-cruiser.mjs` |
| `Modules/X/Renderer`       | `X/Domain`, `X/Contract`, `Shared/Kernel`, `Shared/Ports` (D54, D55), `Shared/I18n`, `Shared/Ui`, `vue`, `pinia`                       |
| `Modules/X/**`             | never `Modules/Y/**`, never `App/**`                                                                                                   |
| `Shared/**`                | never `Modules/**`, never `App/**`                                                                                                     |
| `App/Main`                 | `Modules/*/index.ts`, `Shared/**`                                                                                                      |
| `App/Renderer`             | `Modules/*/renderer.ts`, `Shared/**`                                                                                                   |
| `App/Preload`              | `Modules/*/Contract`, `Shared/Ipc`                                                                                                     |

The compiler enforces the same split a second time through project references:

| tsconfig                 | `lib`           | `types`                  | covers                                            |
| ------------------------ | --------------- | ------------------------ | ------------------------------------------------- |
| `tsconfig.domain.json`   | `ES2023`        | none                     | `**/Domain/**`, `**/Contract/**`, `Shared/Kernel` |
| `tsconfig.main.json`     | `ES2023`        | `node`                   | `Application`, `Infrastructure`, `App/Main`       |
| `tsconfig.preload.json`  | `ES2023`, `DOM` | `node`                   | `App/Preload`                                     |
| `tsconfig.renderer.json` | `ES2023`, `DOM` | `vite/client`            | `**/Renderer/**`, `Shared/Ui`, `App/Renderer`     |
| `tsconfig.tests.json`    | `ES2023`, `DOM` | `node`, `vitest/globals` | `tests/**`                                        |
| `tsconfig.tooling.json`  | `ES2023`        | `node`                   | `eslint-rules/**` (added in Iteration 0)          |

A Domain class that touches `document` or `process` does not compile. A
renderer file that imports `node:fs` does not compile. This is hard security
rule 3 held by the type checker as well as by lint.

### Proposed module map

Iteration 1 turns this into an exact file-by-file move map
(`specs/2026-12-10-typescript-migration/module-map.md`) for sign-off. The
grouping below is a proposal from the file names, not a reading of every file.

| module               | today, main / shared                                                                                                                                                                                                | today, renderer                                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Spreadsheet`        | `xlsx/*`                                                                                                                                                                                                            | `csvAdapter`, `xlsxAdapter`, `utils/{csv,sheetCells,spreadsheetDiff,alignRows,alignColumns,matchRowsByKey}`                                                   |
| `TextTools`          | `textTools`, `textCrypt`, `hashTools`                                                                                                                                                                               | `features/tools`, `utils/{jwt,json,xml,sqlFormat,base64,url,uuid,epoch,regex,hash,jira*,markdown*,…}`                                                         |
| `Clipboard`          | `clipboard*`                                                                                                                                                                                                        | `utils/copyAsFile`                                                                                                                                            |
| `Mail`               | `mail`, `mailAddress`, `mailto`                                                                                                                                                                                     | `features/email`                                                                                                                                              |
| `Backup`             | `autoBackup`, `backupRoute`, `backupZip`, `configBackup`                                                                                                                                                            | `features/configBackup`, `stores/settingsBackup`                                                                                                              |
| `Cli`                | `cli*`, `shellQuote`, `shared/{cliCommands,nameComplete}`                                                                                                                                                           | `utils/{cliCommand,nameComplete}`                                                                                                                             |
| `Runner`             | `runner*`, `curlCommand`                                                                                                                                                                                            | `features/runner`                                                                                                                                             |
| `Claude`             | `claude*`, `mcp*`                                                                                                                                                                                                   | `features/claude`, `utils/claudeLink`                                                                                                                         |
| `LAN`                | `lan/*`, `preload/lanApi`, `shared/{lanProtocol,pairingCodeText}`                                                                                                                                                   | `features/lan`                                                                                                                                                |
| `Vault`              | `vault`, `vaultCrypt`, `kdf`, `storeEntries`, `dataFiles`, `appData`, `inboxStore`, `shared/entryAad`                                                                                                               | `stores/{vaultStore,vaultConfirmations}`, `utils/vaultEntries`                                                                                                |
| `Sharing`            | `sealing`, `sealingTtl`, `share`, `shareCore`, `shareExport`, `snippetSealing`, `trustedKeys`, `keyExchange`, `keyText`, `identityEvents`, `shared/keyName`                                                         | `features/share`, `utils/{shareEntry,shareErrors,recipientSearch,identicon}`                                                                                  |
| `Merge`              | `git*`, `merge*`, `conflict*`                                                                                                                                                                                       | `features/merge`, `utils/mergeConflicts`                                                                                                                      |
| `Snippets`           | `snippets`, `shared/{snippetLanguages,tagPath}`                                                                                                                                                                     | `stores/snippet*`, `stores/tabSnippets`, `utils/snippet*`, `utils/tag*`                                                                                       |
| `Comparison`         | `hashDiff`, `hashing`, `lineIndex*`, `streamedDiff`, `streamWindow`, `decodeText`, `files`, `openFileBatch`, `shared/unifiedDiff`                                                                                   | `stores/{diffStore,diffCopy}`, `adapters/{text,structure,streamed}`, `utils/{diff*,structur*,diagram*,stream*,lines,…}`, `features/{pasteToCompare,openWith}` |
| `ImageExport`        | `diffImage`, `stitchBitmap`, `captureRect`, `exportTarget`                                                                                                                                                          | `features/imageExport`, `utils/{captureTarget,shutter}`                                                                                                       |
| `Tabs`               | —                                                                                                                                                                                                                   | `stores/tab*`, `utils/tab*`                                                                                                                                   |
| `Settings`           | —                                                                                                                                                                                                                   | `stores/{settingsStore,settingsSidebar,editorFontStore}`, `utils/{settings*,themes,editorFonts}`                                                              |
| `QuickLook`          | `quickLook*`                                                                                                                                                                                                        | `quicklook.js`, `utils/quickLook*`                                                                                                                            |
| `Onboarding`         | `demoContent`, `demoFiles`                                                                                                                                                                                          | `features/onboarding`                                                                                                                                         |
| `App` (not a module) | `index`, `window`, `windowStateSaver`, `menu`, `menuSections`, `tray*`, `security`, `links`, `linkPolicy`, `issueUrl`, `launchGuard`, `startSteps`, `env`, `presentation`, `smoke`, `bundleUpdate`, `bundleVersion` | `main.js`, `App.vue`, `menus.js`, `commands`, `stores/{uiStore,errorStore}`                                                                                   |
| `Shared`             | `i18n`, `logger`, `logFormat`, `logRedact`, `shared/{shortcuts,i18n}`                                                                                                                                               | `components/` design system, `styles/`, `icons.js`, `keys.js`, generic composables                                                                            |

`renderer/src/components` (252 files) and `composables` (93 files) are not yet
assigned: each goes to the module that owns its subject, and only what two or
more modules render goes to `Shared/Ui`. The move map decides file by file.

### How modules talk without importing each other (D22)

- **Main ↔ renderer of the same module**: through its `Contract/`. A channel is
  defined once:

  ```ts
  // Modules/Vault/Contract/SaveEntryChannel.ts
  export const saveEntryChannel = defineChannel({
    name: 'vault:saveEntry',
    request: SaveEntryRequestSchema,
    response: resultSchema(SavedEntrySchema, VaultErrorCodeSchema)
  })
  ```

  `App/Preload` builds `window.api` from the channel list, the registrar in
  `Shared/Ipc` parses the request with the schema before the handler runs, and
  the renderer's typed client derives its signature from the same object. A
  handler cannot be registered without a schema because `defineChannel` is the
  only way to obtain a channel.

- **Module A needs something module B owns** (Sharing needs a vault entry):
  the interface goes in `Shared/Ports/` (`EntryReader`), `Vault` implements it,
  `App/Main/CompositionRoot.ts` passes Vault's implementation into Sharing's
  constructor. Neither module names the other.

- **Renderer modules reacting to each other**: the same pattern with a
  `Shared/Ports` interface, handed over explicitly (D56 to D59): a component
  takes it as a typed prop, a store through its factory, and the composition
  root under `App/Renderer` builds each piece once and exports it to the hosts.
  No `provide`/`inject`.

- **Commands** (`utils/commands.js` today): each module exports its command
  rows from `renderer.ts`; `App/Renderer` assembles the registry. The existing
  `commands.test.js` guarantee (every menu action resolves) moves with it.

### Hard security rules under the new layout

Every rule keeps its meaning. What changes is the path each fence is anchored
to, and each must be re-anchored **in the same PR that moves the code**:

| rule                              | new anchor                                                                                                                                                                                                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — offline; `net`/`dgram` fenced | lint ban re-pointed from `src/main/lan/` to `src/Modules/LAN/Infrastructure/`; `http`, `https`, `http2`, `tls` stay banned everywhere. Kill switch, CSP, sandbox, permission handler and `will-navigate` block move to `App/Main` unchanged, each covered by a characterisation test before the move. |
| 2 — dependency audit              | Zod and every dev tool audited in Iteration 0, recorded in `standards.md`.                                                                                                                                                                                                                            |
| 3 — renderer never touches Node   | `no-restricted-imports` + dependency-cruiser + `tsconfig.renderer.json` having no `node` types.                                                                                                                                                                                                       |
| 4 — keys never cross IPC          | a branded `KeyMaterial` type in `Shared/Kernel` that no Zod schema can express; a custom lint rule fails a `Contract/` schema or channel type that references it.                                                                                                                                     |
| 5 — crypto invariants             | Vault and Sharing iterations: negative tests first, 90% mutation score, Docker share roundtrip before and after.                                                                                                                                                                                      |
| 6 — untrusted input               | every import surface parses through a Zod schema with explicit size caps (`.max()` on strings, arrays and byte lengths) before use; fingerprints still recomputed.                                                                                                                                    |
| 7 — sandbox exits                 | `shell.openExternal`, `showItemInFolder`, `openPath`, `execFile`, `spawn` are each wrapped by one gateway class; lint restricts the raw call to that file by allowlist.                                                                                                                               |
| 8 — no injection sinks            | unchanged ESLint bans. **Zod 4 must run with `z.config({ jitless: true })`** — its object-parser fast path uses `new Function`, which the CSP forbids. Verified against 4.6.7 on 2026-12-10; it must run before any schema is constructed (Findings).                                                 |

## Gates

### Tools

| tool                                               | job                                                                                                          | status |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------ |
| `typescript`                                       | compile-time types, project references                                                                       | new    |
| `vue-tsc`                                          | type-checks `.vue`, with `strictTemplates`                                                                   | new    |
| `typescript-eslint`                                | type-aware lint (`strictTypeChecked` + `stylisticTypeChecked`), `naming-convention`                          | new    |
| `oxlint` + `eslint-plugin-oxlint`                  | fast first pass in `pre-commit`; overlap turned off in ESLint                                                | new    |
| `eslint-plugin-diffbro` (in-repo, `eslint-rules/`) | naming vocabulary, class design, IPC and module rules that no package offers                                 | new    |
| `eslint-plugin-unicorn`                            | `no-negated-condition`, `no-for-each` (its name since v80), `prefer-ternary` off, filename rules as fallback | new    |
| `eslint-plugin-sonarjs`                            | cognitive complexity, duplicated functions, collapsible `if`                                                 | have   |
| `eslint-plugin-vue`                                | SFC rules; add `block-lang` ts, type-based `defineProps`/`defineEmits`                                       | have   |
| `dependency-cruiser`                               | the import table above, cycles, orphans; replaces the cycle half of `check-structure.mjs`                    | new    |
| `knip`                                             | unused files, exports and dependencies                                                                       | new    |
| `@stryker-mutator/core` + vitest runner            | mutation score per module (D18)                                                                              | new    |
| `zod` 4                                            | runtime schemas at boundaries (production dependency)                                                        | new    |
| Prettier                                           | formatting                                                                                                   | have   |
| `.githooks/`                                       | `pre-commit`, `pre-push` via `core.hooksPath`; no dependency                                                 | new    |

**VERIFY in Iteration 0** for each new tool: it supports ESLint 10 / Vitest 4 /
the current TypeScript major; it makes no network call at lint or build time; it
has no install script, or the script is read and approved by pinned version.

### Compiler flags (`tsconfig.base.json`)

`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
`noImplicitOverride`, `noPropertyAccessFromIndexSignature`,
`noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`,
`noUnusedParameters`, `useUnknownInCatchVariables`, `verbatimModuleSyntax`,
`isolatedModules`, `forceConsistentCasingInFileNames`, `allowJs: true`,
`checkJs: false`. Not `noEmit`: a referenced project may not disable emit
(TS6310), so each project sets `emitDeclarationOnly` into
`node_modules/.cache/tsc/` and electron-vite still does the real emitting.

### Type discipline (ESLint, error level, `.ts` and `.vue`)

| rule                                                                                 | effect                                                                                       |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `@typescript-eslint/no-explicit-any`, the five `no-unsafe-*` rules                   | `any` cannot enter or spread                                                                 |
| `@typescript-eslint/no-non-null-assertion`                                           | no `!`                                                                                       |
| `@typescript-eslint/consistent-type-assertions` (`assertionStyle: 'never'`)          | no `as`; allowed only in files listed in `eslint-rules/castAllowlist.ts`, each with a reason |
| `@typescript-eslint/ban-ts-comment`                                                  | no `@ts-ignore`; `@ts-expect-error` needs a 10+ character reason                             |
| `@typescript-eslint/explicit-function-return-type`, `explicit-module-boundary-types` | every function states what it gives back                                                     |
| `@typescript-eslint/explicit-member-accessibility`                                   | `public`/`private` on every member                                                           |
| `@typescript-eslint/prefer-readonly`                                                 | fields are `readonly` unless reassigned                                                      |
| `@typescript-eslint/switch-exhaustiveness-check`                                     | a `Result` or union handled in full                                                          |
| `@typescript-eslint/no-floating-promises`, `no-misused-promises`                     | no dropped promise                                                                           |
| `@typescript-eslint/only-throw-error`, `no-empty` for `catch`                        | D19                                                                                          |
| `@typescript-eslint/consistent-type-imports`                                         | matches `verbatimModuleSyntax`                                                               |
| `no-restricted-syntax` on `TSEnumDeclaration`                                        | D30                                                                                          |
| `no-param-reassign` (`props: true`)                                                  | inputs are not mutated                                                                       |

### Size, complexity and shape

Applied to every `.ts` file. `.js` files keep today's numbers until converted,
so the legacy baseline does not explode on day one.

| gate                        | today       | `.ts`     | rule                                   |
| --------------------------- | ----------- | --------- | -------------------------------------- |
| file lines                  | 250         | 200       | `max-lines`                            |
| function / method lines     | 60          | 30        | `max-lines-per-function`               |
| statements per function     | —           | 15        | `max-statements`                       |
| class lines                 | —           | 150       | `diffbro/max-class-lines`              |
| classes per file            | —           | 1         | `max-classes-per-file`                 |
| public methods per class    | —           | 7         | `diffbro/max-public-methods`           |
| constructor dependencies    | —           | 4         | `diffbro/max-constructor-dependencies` |
| parameters                  | 4           | 3         | `@typescript-eslint/max-params`        |
| cyclomatic complexity       | 10          | 6         | `complexity`                           |
| cognitive complexity        | 15          | 8         | `sonarjs/cognitive-complexity`         |
| nesting depth               | 3           | 2         | `max-depth`                            |
| nested callbacks            | —           | 2         | `max-nested-callbacks`                 |
| `.vue` file/template/script | 250/120/100 | unchanged | `max-lines`, `vue/max-lines-per-block` |

Early returns and flat control flow:

| rule                                        | effect                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| `no-else-return` (`allowElseIf: false`)     | no `else` after a `return`                                                   |
| `no-lonely-if`, `sonarjs/no-collapsible-if` | no `if` nested alone inside an `else` or another `if`                        |
| `unicorn/no-negated-condition`              | the positive branch comes first                                              |
| `diffbro/prefer-guard-clause`               | fails a function whose body is one `if` wrapping everything                  |
| `max-depth` 2                               | the structural backstop: deeper nesting has to be extracted or returned from |

Class design (D14):

| rule                                     | effect                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `diffbro/no-inheritance`                 | `extends` only from an `abstract` class or `Error`, depth 1                                                              |
| `@typescript-eslint/no-extraneous-class` | no static-only or empty class                                                                                            |
| `class-methods-use-this`                 | a method that ignores `this` is a function, not a method                                                                 |
| `diffbro/no-public-mutable-field`        | state changes only through methods                                                                                       |
| `diffbro/constructor-injects-interfaces` | in `Application/`, a constructor parameter's type is an interface or a Domain type, never a class from `Infrastructure/` |
| `diffbro/no-new-in-application`          | collaborators are injected; `new` is allowed for Domain value objects and errors only                                    |

Boundaries:

| rule                                  | effect                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `diffbro/channel-requires-schema`     | `ipcMain.handle` / `ipcRenderer.invoke` appear only in `Shared/Ipc`        |
| `diffbro/no-key-material-in-contract` | hard rule 4                                                                |
| `diffbro/no-inferred-duplicate`       | a type in `Contract/` is `z.infer` of its schema, never hand-written twice |
| `diffbro/result-at-boundary`          | a channel's response type is a `Result`                                    |

### Naming

`@typescript-eslint/naming-convention` carries casing:

| selector                              | format                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------- |
| class, interface, type alias          | `PascalCase`; interface must not match `^I[A-Z]`; class must not end `Impl` |
| type parameter                        | `PascalCase`, prefix `T` (`TEntry`), never a bare `T`                       |
| function, method, variable, parameter | `camelCase`, no leading or trailing underscore                              |
| boolean variable, parameter, property | `camelCase` with prefix `is`/`has`/`can`/`should`/`will`/`may`              |
| module-level constant                 | `UPPER_CASE` or `camelCase`                                                 |
| Zod schema                            | `PascalCase` ending `Schema`                                                |
| channel                               | `camelCase` ending `Channel`                                                |

`eslint-plugin-diffbro` carries meaning. This is the PHPStan-custom-rule
equivalent: each rule is a small AST visitor with type information, unit-tested
with `RuleTester`, reading its word lists from one file.

| rule                                 | fails                                                                                                                                                                      | passes                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `naming/predicate-reads-as-question` | a function whose return type is `boolean` or a type predicate and whose name lacks a question prefix: `skipped(tab)`, `same(a, b)`                                         | `isSkipped(tab)`, `isSameRect(a, b)`    |
| `naming/no-bare-modifier`            | a function named with an adjective or past participle alone: `finite`, `changed`, `sorted`                                                                                 | `isFinite`, `sortRows`, `sortedRows`    |
| `naming/mutator-returns-nothing`     | a `set*`/`mark*`/`toggle*`/`add*`/`remove*`/`clear*`/`dismiss*` method returning anything but `void`, `Promise<void>` or a `Result`                                        | `setTheme(): void`                      |
| `naming/reader-does-not-mutate`      | a method named as a noun phrase or `read*`/`find*`/`list*`/`to*` that assigns to `this` or to a parameter                                                                  |                                         |
| `naming/get-is-allowlisted`          | `get*` outside the allowlist                                                                                                                                               | `toolRows()`, allowlisted `getIdentity` |
| `naming/io-verb-is-async`            | `fetch*`/`load*`/`read*`/`write*`/`save*` on a function that returns no `Promise` and takes no port; and the reverse for `parse*`/`build*`/`format*` returning a `Promise` |                                         |
| `naming/banned-vocabulary`           | an identifier or filename containing a banned word as a whole camel-case segment                                                                                           |                                         |
| `naming/class-role-suffix`           | a class whose name does not end in a vocabulary suffix, or whose suffix does not belong in its directory                                                                   | `Infrastructure/VaultFileGateway.ts`    |
| `naming/filename-matches-export`     | a file whose name differs from its single exported class, type, component or function                                                                                      |                                         |
| `naming/single-export`               | a `.ts` file under `Modules/` with more than one runtime export (types that belong to the export are fine)                                                                 |                                         |
| `naming/domain-term-in-glossary`     | a Domain value-object class whose name is not a term in `docs/glossary.md`                                                                                                 |                                         |

`eslint-rules/vocabulary.ts` — the one file the naming rules read. Changing it
needs maintainer sign-off (D15):

```ts
export const ROLE_SUFFIXES = {
  Service: ['Application'],
  Policy: ['Domain'],
  Validator: ['Domain', 'Contract'],
  Factory: ['Domain', 'Application'],
  Builder: ['Domain', 'Application'],
  Parser: ['Domain'],
  Formatter: ['Domain'],
  Repository: ['Infrastructure'],
  Gateway: ['Infrastructure'],
  Adapter: ['Infrastructure', 'Domain'],
  Handler: ['Infrastructure'], // IPC only
  Command: ['Renderer', 'Application'],
  Error: ['Domain', 'Application', 'Infrastructure']
} as const

// A Domain class with none of these suffixes is a value object or entity and
// must be a glossary term.

export const BANNED_SEGMENTS = [
  'data',
  'info',
  'item',
  'obj',
  'object',
  'thing',
  'stuff',
  'tmp',
  'temp',
  'val',
  'value',
  'res',
  'result',
  'ret',
  'arr',
  'list',
  'str',
  'num',
  'cb',
  'manager',
  'helper',
  'util',
  'utils',
  'processor',
  'controller',
  'wrapper',
  'handle',
  'process',
  'do',
  'perform',
  'execute',
  'misc',
  'common',
  'base'
] as const

export const BANNED_SEGMENT_EXCEPTIONS = [
  'Result', // the Shared/Kernel type
  'resultSchema'
  // each further exception: the identifier, then why it is the right word
] as const

export const GET_ALLOWLIST = ['getIdentity'] as const
export const MIN_IDENTIFIER_LENGTH = 3 // i, j, x, y allowed as loop or coordinate names
```

`item`, `value`, `list` and `result` are the words most likely to draw
objection: they are banned as _whole names or leading segments_, so
`selectedEntry` and `tabList` are the intended replacements. Tune the list at
the pilot checkpoint, not during a module iteration.

### Ratchets

Same contract as `legacySize.mjs`: an entry permits what exists and nothing
more, a stale entry fails, a number is never raised.

| file                            | holds                                                                                                                        | reaches zero at |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `scripts/lib/jsRemaining.mjs`   | every `.js` file left under `src/` and `tests/`. A new `.js` fails; a listed file that is gone must be deleted from the list | close-out       |
| `scripts/lib/legacySize.mjs`    | existing size debt, paths updated as files move                                                                              | close-out       |
| `scripts/lib/knownCycles.mjs`   | known import cycles, found by dependency-cruiser. Replaced `structure-baseline.json` in Iteration 0                          | close-out       |
| `scripts/lib/knipBaseline.mjs`  | knip findings that predate it. A new one fails; a fixed one must be deleted from the list                                    | close-out       |
| `scripts/lib/namingDebt.mjs`    | naming violations in `.js` not yet converted. `.ts` files get no entries, ever                                               | close-out       |
| `eslint-rules/castAllowlist.ts` | files allowed an `as` cast, each with a reason. May grow only with a written reason                                          | stays, small    |
| `stryker` thresholds per module | mutation score; `break` set to the module's achieved score after its iteration                                               | stays           |

### Where each gate runs

| stage                | runs                                                                                                | budget        |
| -------------------- | --------------------------------------------------------------------------------------------------- | ------------- |
| `pre-commit`         | oxlint, ESLint (with the naming plugin) and Prettier `--check` on staged files; `jsRemaining` check | seconds       |
| `pre-push`           | `vue-tsc -b` (one command for every project), dependency-cruiser, knip, unit tests                  | a few minutes |
| `npm run check` / CI | everything above, plus style-token, theme-depth, i18n, raw-text guards, coverage floors, build      | as today      |
| per module, by hand  | Stryker on the module, `make e2e`, and for Vault/Sharing the Docker share roundtrip                 | —             |

The hooks are plain shell in `.githooks/`, activated by a `prepare` script
running `git config core.hooksPath .githooks`. They must find Node themselves:
the agent shell has none on `PATH`, so each hook sources `nvm` when `node` is
missing and fails with a clear message rather than skipping.

## The module loop

Every module iteration follows these steps in order. Each step is a commit;
the iteration is one PR, or a git-spice stack when it exceeds roughly 1,500
changed source lines (`Comparison`, `LAN`, `Sharing` will).

1. **Inventory.** List the module's files from `module-map.md`, its IPC
   channels, its persisted files, its `window.api` members and every test that
   covers it today. Write the list into the iteration's section here.
2. **Characterise — negative cases first.** In
   `tests/Characterisation/<Name>/`, in TypeScript, write tests against the
   surface that will not change: IPC channel name and payload in, response out;
   file bytes in, parsed value or refusal out; store action in, observable state
   out. Order: malformed input, oversized input, wrong key, tampered bytes,
   expired, unauthorised, missing — then the success paths. Run against the
   existing JavaScript. All green.
3. **Prove the suite guards.** Run Stryker on the module's existing `.js` with
   only the characterisation suite. Required score: 80%, or 90% for
   `Vault` and `Sharing`. Add tests for surviving mutants until it is met.
   Record the score.
4. **Freeze.** Commit the characterisation suite. From here to step 9 it is not
   edited. If a test turns out to be wrong, stop, fix it in its own commit
   against the _old_ code, re-run step 3, and say so in the PR.
5. **Contract.** Write `Contract/`: one Zod schema per request and response,
   one `defineChannel` per channel, types by `z.infer`. Size caps on every
   string, array and byte field that comes from outside.
6. **Domain.** Write the Domain classes and their typed unit tests together
   (`tests/Modules/<Name>/Domain/`). No I/O, no Electron, no Node built-ins.
7. **Ports, Application, Infrastructure.** Interfaces first (in the module, or
   in `Shared/Ports` when a second module needs them), then services, then
   gateways and handlers. Unit tests use in-memory fakes of the ports, never
   `vi.mock` of `electron` or `fs`.
8. **Renderer.** Store becomes a thin `defineStore` over injected Domain
   classes; components move to `Renderer/Components/` as
   `<script setup lang="ts">` with type-based `defineProps`/`defineEmits`;
   `shaped(...)` validators and JSDoc typedefs for the module are deleted.
9. **Wire and delete.** Register the module in the composition roots, delete
   the old `.js` files and their old unit tests, remove their entries from
   `jsRemaining.mjs`, `legacySize.mjs` and `namingDebt.mjs`, and re-point every
   path-anchored guard (see the checklist below).
10. **Verify.** Characterisation suite green and untouched (`git diff` on it is
    empty since step 4). Stryker on the new code with the full suite meets the
    same threshold. `npm run check` green. `make e2e` green. Crypto modules:
    Docker share roundtrip. Any visual diff: none is expected; if a component
    moved, run `make theme-sweep`.
11. **Sweep.** `/validate`: no prose comments, no leftover JSDoc types, no
    `TODO`.

### Path-anchored guards to re-point when files move

A directory move that passes CI while silently removing enforcement is the
failure `standards.md` already warns about. Check each on every move:

- `eslint.config.mjs`: `no-restricted-imports` layering, the `net`/`dgram`
  allowance for LAN, per-directory overrides
- `scripts/lib/featureDirs.mjs` (style and theme guards discover
  `features/*/components/styles`) → must discover `Modules/*/Renderer/Styles`
- `vitest.config.mjs` coverage `include` and the floors
- `scripts/check-i18n.mjs`, `check-raw-text.mjs`, `rawTextBaseline.json`
- `scripts/lib/legacySize.mjs`, `knownCycles.mjs`, `knipBaseline.mjs`,
  `jsRemaining.mjs`, `namingDebt.mjs`, and the path patterns in
  `scripts/lib/hookSteps.mjs` and `.oxlintrc.json`
- `electron.vite.config.mjs` entries and the `@` alias; `electron-builder.yml`
- `e2e/` and `scripts/` imports of anything under `src/`
- `tests/menuMap.fixture.js`, `tests/setup.js`, `tests/stubs`
- docs that name a path: `standards.md`, `security.md`, `ipc-security.md`,
  `architecture.md`, `CLAUDE.md`, `.claude/skills/*`

On macOS and Windows the file system is case-insensitive: renaming `shared` to
`Shared` needs a two-step `git mv` (`shared` → `shared_` → `Shared`), or the
change is invisible to git and breaks the Linux build.

## Iterations

Order is lowest risk and fewest dependants first, crypto after the loop has
been run eight times, the largest module after that, the app shell last.

### Iteration 0 — Tooling and gates, no source changes

- [x] Audit and add: `typescript` (6.0.x, see Findings), `vue-tsc`,
      `typescript-eslint`, `oxlint`, `eslint-plugin-oxlint`,
      `eslint-plugin-unicorn`, `dependency-cruiser`, `knip`, plus
      `@types/node` and `@typescript-eslint/utils`, which the plan had not
      listed. Each audit is recorded in `standards.md` rule 2. Installed
      through `make install`.
- [x] `@stryker-mutator/core`, `@stryker-mutator/vitest-runner`: failed the
      audit as published; accepted by the maintainer on 2026-12-10 with an
      `overrides` entry for `qs` (Findings).
- [x] Audit `zod` 4 as a production dependency: runtime deps, network, `eval` /
      `new Function` use, install scripts, `npm audit`. Confirm jitless mode.
- [x] `tsconfig.base.json` and the six project configs (the sixth,
      `tsconfig.tooling.json`, covers `eslint-rules/`). `npm run typecheck`
      (`vue-tsc -b`) passes with zero `.ts` files.
- [x] electron-vite and Vitest resolve `.ts`; `@vitejs/plugin-vue` handles
      `lang="ts"`. One throwaway `.ts` file imported from a `.js` file builds,
      tests and packages, then is removed.
- [x] ESLint: typescript-eslint type-aware config for `**/*.ts` and `.vue`,
      the Type discipline table, the `.ts` size numbers. Existing `.js` rules
      untouched.
- [x] `eslint-rules/` plugin skeleton with `vocabulary.ts`, and the rules that
      do not need the new layout: the seven `naming/*` rules that Iteration 1
      does not list (`predicate-reads-as-question`, `no-bare-modifier`,
      `mutator-returns-nothing`, `reader-does-not-mutate`,
      `get-is-allowlisted`, `io-verb-is-async`, `banned-vocabulary`),
      plus `prefer-guard-clause`, `no-inheritance`, `max-class-lines`,
      `max-public-methods`, `max-constructor-dependencies`,
      `no-public-mutable-field`. Each rule has `RuleTester` tests under
      `tests/eslint-rules/` with failing and passing fixtures.
- [x] `scripts/lib/jsRemaining.mjs` generated from the tree, and its check
      wired into `check:static`.
- [x] `scripts/lib/namingDebt.mjs`: run the naming rules over existing `.js`,
      record counts per file, wire the shrink-only check.
- [x] dependency-cruiser config reproducing `structure-baseline.json` exactly;
      then the cycle half of `check-structure.mjs` is removed. The import table
      is added as rules that match nothing yet.
- [x] knip configured, baseline of current findings recorded as shrink-only.
- [x] Stryker config with the Vitest runner; `npm run mutate -- <glob>` works
      on one existing file.
- [x] `.githooks/pre-commit`, `.githooks/pre-push`, `prepare` script; both
      hooks tested by committing a deliberate violation and seeing it refused.
- [x] CI: `vue-tsc -b`, oxlint, dependency-cruiser and knip added to
      `check:static`; green on ubuntu and windows (run 48629509202).

**Exit:** `npm run check` green on both CI platforms; zero files under `src/`
changed; a new `.js` under `src/` fails the build; a deliberately bad `.ts`
fixture trips every gate in the tables above.

### Iteration 1 — Skeleton, shared kernel, move map

- [x] `module-map.md`: every file under `src/` assigned to a module layer,
      `App` or `Shared`, including all 252 components and 93 composables.
      **Signed off 2026-12-10 (D46).**
- [x] `src/Shared/Kernel`: `Result`, `DomainError`, `assertNever`, branded id
      helper, `KeyMaterial` brand. Typed tests.
- [x] `src/Shared/Ipc`: `defineChannel`, `resultSchema`, the main-side
      registrar (parses with the schema, converts a thrown `DomainError` to an
      `err` result, logs anything else), the preload builder, the renderer
      client. Characterised against one existing channel end to end in e2e
      (`hash:text`, `e2e/ipc-registrar.spec.mjs`, green before and after).
- [x] `src/Shared/Ports`: none yet, by D44. `Clock`, `FileSystem`, `Logger`,
      `SecretStore` (`safeStorage`), `Dialogs` and `ProgramRunner` (D45) each
      arrive with the first module that needs them.
- [x] `src/App/{Main,Preload}` composition roots, called from the existing
      entry points so old and new wiring coexist. `App/Renderer`'s arrives with
      the first renderer code that needs it (D44).
- [x] Remaining plugin rules now that the layout exists: `class-role-suffix`,
      `filename-matches-export`, `single-export`, `domain-term-in-glossary`,
      `constructor-injects-interfaces`, `no-new-in-application`, and the four
      boundary rules.
- [x] dependency-cruiser import table live for `src/Modules`, `src/Shared`,
      `src/App`.
- [x] Mirror check: a class under `src/` with no test at the mirrored path
      fails `check:static`.

**Exit:** the app builds and passes `make e2e` with one channel served through
the new registrar; every plugin rule has tests; `module-map.md` is signed off.

### Iteration 2 — Pilot: `Spreadsheet`

Self-contained, pure parsing, no crypto, no sandbox exit, already owns its only
`Error` subclass. Run the full module loop.

#### Inventory (loop step 1)

**Files, 18 from `module-map.md` plus four the pilot needs in `Shared/Ui`:**

| today                                                                                                                       | becomes                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main/xlsx/{index,parse,styles,sheet,unzip,errors}.js`                                                                      | `Domain` (parsers, the inflation policy, `XlsxError`), `Application` (the reader service and its two ports), `Infrastructure` (the `fflate` and `saxen` adapters) |
| `main/xlsx/{numfmt,r1c1}.js`                                                                                                | `Domain`                                                                                                                                                          |
| `renderer/src/utils/{csv,sheetCells,alignColumns,alignRows,matchRowsByKey,spreadsheetDiff}.js`                              | `Domain`                                                                                                                                                          |
| `renderer/src/adapters/{csvAdapter,xlsxAdapter}.js`                                                                         | `Domain`                                                                                                                                                          |
| `renderer/src/components/{RowMatchMenu,SpreadsheetGrid}.vue` and their two stylesheets                                      | `Renderer/Components`, `Renderer/Styles`                                                                                                                          |
| `renderer/src/components/AppIcon.vue`, `renderer/src/icons.js`, `renderer/src/composables/{usePopover,useBackdropClose}.js` | `Shared/Ui` — the two components import them, and a module's renderer may import nothing legacy (maintainer, 2026-12-10)                                          |

`SpreadsheetDiffViewer.vue`, `SpreadsheetStatusBand.vue`, `SheetTabBar.vue`,
`useSpreadsheetDiff.js` and `utils/changeRegister.js` are `Comparison`'s by the
map. They stay legacy and import this module's `renderer.ts`.

**IPC channels: none of its own.** A workbook reaches the renderer inside the
answer of `Comparison`'s file-read handlers (`src/main/files.js`, which calls
`readXlsx`). So this module has no `window.api` member and no route; its
main-side surface is one function the legacy `files.js` calls.

**Persisted data: none of its own.** The sheet shape
(`{ name, rows, cells, hidden, hiddenRows, truncated }`, cell extras
`{ f, n, d, e, dt }`) is held inside saved and shared comparisons by `Vault`
and `Sharing`, so it is a wire format and its field names cannot change here.

**What imports it today:** `main/files.js`; `adapters/index.js`,
`stores/diffStore.js`, `utils/changeRegister.js`,
`composables/useSpreadsheetDiff.js`, `components/SpreadsheetDiffViewer.vue`;
`tests/stress/diff-stress.test.js`.

**Tests that cover it today (1,676 lines, 11 files):**
`tests/main/xlsx/{reader,numfmt,r1c1}.test.js`,
`tests/renderer/utils/{csv,sheetCells,alignRows,alignColumns,matchRowsByKey,spreadsheetDiff}.test.js`,
`tests/renderer/adapters/{csvAdapter,xlsxAdapter}.test.js`. Indirectly:
`tests/renderer/utils/changeRegister.test.js`,
`tests/renderer/composables/useSpreadsheetDiff.test.js`,
`e2e/spreadsheet.spec.mjs`, `e2e/csv-grid.spec.mjs`.

**The surface the characterisation suite holds** (`tests/Characterisation/Spreadsheet/`,
bound in one file, `subject.ts`): `.xlsx` bytes and limits in, sheets or a
refusal code and message out; delimited text in, rows out, with the sniffed
delimiter and the grid offer; the two adapters; `diffWorkbooks` and `alignRows`
with every option; `columnName`; and what one cell of a diff shows.

**Exit, in addition to the loop's:** a written pilot report in **Findings**:
where each limit in the Size table forced a worse design rather than a better
one (parsers against complexity 6 and 15 statements are the likely place),
which vocabulary bans produced awkward names, how long each loop step took.

### Checkpoint — limits and vocabulary review

**Held 2026-12-11; see D48 to D51.**

Not an iteration. The maintainer reads the pilot report and confirms or adjusts
the numbers in **Gates** and the lists in `vocabulary.ts`. Any adjustment is an
edit to this plan and to the config, made once, before Iteration 3. After this
point the numbers only go down.

### Iterations 3–18 — one module each

Each follows the module loop. Notes are what is specific to the module.

- [x] **3 — `TextTools`.** Many small pure functions; most stay functions (D34).
      Tests the "function file named after its function" rule at volume.
- [x] **4 — `Clipboard`.** Sandbox exit: staging directory, `powershell.exe`
      `SetFileDropList`. Characterise that the path travels by environment
      variable and never in argv, the 30-minute prune, both sweeps, and the
      secret-snippet refusal, before anything moves.
- [x] **5 — `Mail`.** `openExternal` call site. Characterise `mailto:` built in
      main only, `attach`/`attachment` refused, addresses from the trust store.
- [x] **6 — `Backup`.** Zip inflation bounds and config import are untrusted
      input: schema with size caps.
- [x] **7 — `Cli`.** Shares code with the renderer through `shared/`; that
      code becomes this module's `Domain/`.
- [x] **8 — `Runner`.** `spawn`/`execFile` behind one `ProcessRunner` gateway.
      Characterise: language not enabled is refused, secret snippet refused,
      typed path rules, renderer picks by index, fixed argv, curl splitting
      refuses shell syntax.
- [x] **9 — `Claude`.** MCP over stdio. Characterise the grant check, that
      secret snippets and received diffs are never shared, propose-only.
- [x] **10 — `LAN`.** The only sockets in main. Re-point the `net`/`dgram`
      lint allowance to `Modules/LAN/Infrastructure/` in the same commit as the
      move, and prove it by adding a `net` import elsewhere and seeing lint
      fail. Characterise private-address binding, pre-read drop, frame size
      checks, off closes both. A stack of at least three PRs.
- [x] **11 — `Vault`.** Crypto. Negative tests first: tampered ciphertext,
      tampered AAD metadata, wrong key, truncated file, wrong KDF parameters.
      Golden files: vault files written by the current release must open after
      the refactor, byte-for-byte fixtures committed under `tests/data/` for
      this purpose in `tests/data/golden/` (D32 — amend the rule in
      `standards.md`). 90% mutation score. Docker roundtrip.
- [x] **12 — `Sharing`.** Crypto. Negative tests first, one per invariant in
      hard rule 5: audience binding in signature and in GCM AAD, per-recipient
      wrap binding, list never unbound, retired key decrypts only, rotation
      record signed by both keys and advisory, TTL cap on both sides. Golden
      `.diffbro` and `.diffbrokey` files from the current release must open.
      A file sealed by the new code must open in the _current release build_
      and the reverse — run both directions in Docker. 90% mutation score.
- [x] **13 — `Merge`.**
- [x] **14 — `Snippets`.** `snippetStore` is 431 lines of legacy size debt; it
      ends as a thin store over Domain classes and its `legacySize` entry is
      deleted.
- [x] **15 — `Comparison`.** The largest. `diffStore` (696 lines) is split
      here. Adapters become classes implementing one `ComparisonAdapter`
      interface, registered in the composition root. Split into a stack: main
      cores → adapters → store → viewers.
- [x] **16 — `ImageExport`, `Tabs`, `Settings`.** Three small loops, one PR
      each.
- [x] **17 — `QuickLook`, `Onboarding`.** `QuickLook` has the macOS-only spec:
      run `e2e/quick-look-window-recovery.spec.mjs` on the host, red→green by
      hand as `standards.md` describes.
- [x] **18 — `Shared/Ui` and remaining composables.** Design-system components
      and generic composables convert in place. No visual change is intended;
      run `make theme-sweep` across all 20 themes and the pseudolocale spec to
      prove it.

### Iteration 3 — `TextTools`: inventory and slices (loop step 1)

53 files and about 4,400 lines, 2.5 times the pilot, so it is a stack of three
slices, each run through the loop and committed on its own (local, D47).

| slice        | files                                                                                                                                                                                                       | what it holds                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A — main     | `main/{textTools,textCrypt,hashTools}.js`                                                                                                                                                                   | three channels of its own (`crypto:encryptText`, `crypto:decryptText`, `crypto:decryptTextRaw`) and `hash:file`, beside `hash:text` from Iteration 1; the passphrase crypto core |
| B — domain   | `utils/{base64,epoch,formatType,hash,jiraMarkup,jiraRender,jiraSerialize,json,jwt,markdownMarkup,markdownRender,markdownSerialize,markupEdit,regex,sqlFormat,textFormats,toolGroups,tools,url,uuid,xml}.js` | pure functions, about 2,300 lines, 20 test files                                                                                                                                 |
| C — renderer | 17 components, `features/tools/*`, `menuTools.js`, `monaco-jira.js`, `composables/{useContentEditable,useFormatToolbar,usePanelScroll}.js`, `utils/{caret,domFormat,domToBlocks}.js`                        | the three `utils` files touch the DOM, so they are `Renderer`, not `Domain`                                                                                                      |

**Start with slice B**: it needs no port and no decision. **A utility that
needs a global outside `ES2023` does not compile in `Domain`**: `jwt.js` uses
`atob`, `TextDecoder` and `Date#toLocaleString`, and `base64`, `url`, `uuid`,
`hash` and `xml` are likely the same. Such a file goes to `Renderer`, or takes
what it needs as a parameter; decide per file, at step 6.

**`window.api` members:** `encryptText`, `decryptText`, `decryptTextRaw`,
`hashText`, `hashFile`.

**Persisted data:** none in main. The encrypted-text blob
(`diffbro-textcrypt/1`) is a format a user keeps, so its bytes are pinned by
golden fixtures before the crypto core moves (D32).

**What slice A needs from other modules, each as a port lent by the legacy main
process until its owner converts (D44):** key derivation (`main/kdf.js`,
`Vault`), file hashing (`main/hashing.js`, `Comparison`), the open-file dialog
and main's `t`.

**What slice C needs that is still legacy:** `SegmentedControl.vue`,
`JiraInline.vue`, `ToolEpoch.vue`, `ToolLines.vue`, the composables
`useCommands`, `useCopyFeedback`, `useHighlightedInput`, `useQuickLookKeys`,
`useToolDraft` and `useToolOutput`, `i18n/index.js`, `keys.js`, `persist.js`,
`utils/miniHighlight.js` and `utils/props.js`. Each is settled by D46 when
slice C starts: generic code several modules import goes to `Shared`.

**Who imports the module from outside:** `main/index.js`; in the renderer
`TextToolDialog.vue`, `QuickLook.vue`, `QuickLookCompose.vue`,
`SnippetDocument.vue`, `SnippetEditorActions.vue`, `HomePanel.vue`,
`SavedDiffs.vue`, `CommandPalette.vue`, `EncryptDecryptDialog.vue`,
`ToolEpoch.vue`, `menus.js`, `monaco-setup.js`, `stores/{diffStore,settingsStore}.js`,
`composables/useSnippetFormat.js` and
`utils/{commands,quickLookCommands,detectLanguage,structuralDiff,settingsDef}.js`.

**Tests that cover it today:** 32 files: `tests/main/textCrypt.test.js`, 23
under `tests/renderer/utils`, three composable tests, `toolsStore.test.js`, and
four that reach it indirectly (`commands`, `quickLookCommands`,
`settingsStore`, `serializeRoundTrip`).

**Slice C, as settled on 2026-12-11 (D52 to D55):**

- [x] _Groundwork 1: the catalogue in `Shared/I18n`_ (D52, `58ef0eef`).
- [x] _Groundwork 2: generic renderer code in `Shared/Ui`._ `SegmentedControl.vue`,
      `useCopyFeedback`, `useHighlightedInput`, `miniSpans` and `miniLines` with
      `prism.ts`, `isStepBack`, and the renderer's vue-i18n instance with `t`,
      `setLocale` and `activeLocale`. The legacy `renderer/src/i18n/index.js` is
      now a shim that starts the instance in the persisted locale.
- [x] _Groundwork 3: the first ports and the first `App/Renderer` composition
      root_, added with their first consumer (D44), so in the same commit as the
      module's renderer, and wired by D56 to D59: persistence for the tools
      store through `createToolsStore(storage)`, `copyText` and the module's
      own typed client for `hashText` and `hashFile` as props on the panels
      that use them, `runCommand` as a prop on `ToolTiles`. The composition root
      exports the built pieces; `TextToolDialog`, `QuickLook`, `HomePanel`,
      `SavedDiffs` and the sidebar import them and pass them down.
- [x] _The module's renderer._ The 17 components plus `JiraInline`, `ToolEpoch`
      and `ToolLines` (D53), `features/tools` (store, index, two components),
      `monaco-jira.js`, `useContentEditable`, `useFormatToolbar`,
      `usePanelScroll`, `caret`, `domFormat`, `domToBlocks`; `utils/lines.js` to
      Domain. `useToolDraft` and `useToolOutput` are the module's own and are
      exported from `renderer.ts` for the two legacy dialogs that share them.
      `HighlightedTextarea.vue` is the module's. Characterise first what has
      logic and no e2e of its own: the tools store, `useContentEditable`,
      `useFormatToolbar`, `usePanelScroll`, `caret`, `domFormat`, `domToBlocks`,
      `utils/lines`. A component move needs `make theme-sweep`.

**Corrections to the inventory, found on the way:**

- `menuTools.js` builds the in-app Tools menu from run callbacks and shortcut
  labels. It is menu wiring and stays for the `App` shell (Iteration 19), so
  `keys.js` does not have to move now.
- `QuickLookConvert.vue` needs one function of `useQuickLookKeys`, `isStepBack`.
  Only that moved to `Shared/Ui`; the composable stays legacy and imports it.
- `persist.js` does not move (D54), and `useCommands` is not imported by the
  module (a port instead).

**Loop steps, per slice** (1 is the inventory above):

| step                                 | B — domain                           | A — main                           | C — renderer                                  |
| ------------------------------------ | ------------------------------------ | ---------------------------------- | --------------------------------------------- |
| 2 characterise                       | [x] 445 cases                        | [x] 84 cases                       | [x] 113 cases                                 |
| 3 prove                              | [x] 93.79%                           | [x] 84.21%                         | [x] 89.27%                                    |
| 4 freeze                             | [x] `193f784c`                       | [x] `b3caa36e`                     | [x] `4777fa59`                                |
| 5 contract                           | none of its own                      | [x] four channels, the envelope    | [x] `HashClient`                              |
| 6 domain                             | [x]                                  | [x] the error and its message keys | [x] `transformLines`, `replaceText`           |
| 7 ports, application, infrastructure | none                                 | [x]                                | [x] `Persistence`, `CopyText`                 |
| 8 renderer                           | [x] the five that need a browser API | none                               | [x] 22 components, the store, the composables |
| 9 wire and delete                    | [x]                                  | [x]                                | [x]                                           |
| 10 verify                            | [x]                                  | [x]                                | [x]                                           |
| 11 sweep                             | [x]                                  | [x]                                | [x]                                           |

### Iteration 19 — `App` shell

- [x] `App/Main`: `index`, window, menu, tray, `security` (kill switch, CSP,
      permission handler, `will-navigate`), `links`/`linkPolicy`. Characterise
      every fence in hard rules 1 and 7 before moving it: a request is blocked,
      a permission is denied, a navigation is refused, each `openExternal`
      route confirms first.
- [x] `App/Preload`: `window.api` is now built entirely from module contracts;
      the hand-written preload is deleted. An e2e asserts the set of
      `window.api` keys equals the set before the migration.
- [x] `App/Renderer`: `main.ts`, `quicklook.ts`, `App.vue`, command registry
      assembled from modules, `menus`.
- [x] Old `src/main`, `src/preload`, `src/renderer`, `src/shared` directories
      are gone.

**Exit:** `jsRemaining.mjs` lists nothing under `src/` or `tests/`.

### Iteration 20 — Close-out

Split by D64: the first four items run now, as Iteration 20; the rest run
last, after Iterations 22 and 21, as the final close-out.

- [x] `allowJs` removed. `jsRemaining.mjs`, `namingDebt.mjs`,
      `legacySize.mjs` and `types.js` deleted; `shaped()` and
      `utils/props.js` deleted.
- [x] `.js` lint config branches removed from `eslint.config.mjs` for `src/`
      and `tests/`.
- [x] Coverage floors raised to the achieved numbers; Infrastructure behind
      ports is now in the measured set.
- [x] knip clean. dependency-cruiser reports no cycle and no orphan.
- [x] Rewrite `docs/standards.md`, `CLAUDE.md`, `docs/architecture.md`,
      `docs/ipc-security.md`, `docs/security.md`, `README.md`, and the
      `implement`, `validate` and `audit` skills for TypeScript, the module
      layout, the class rules and the naming vocabulary. Every path named in a
      hard security rule is updated.
- [x] Full verification (the two macOS checks that need visible windows skipped by the maintainer, 2026-12-14): `npm run check` on ubuntu and windows, `make e2e`,
      macOS host e2e including the gated specs, `make theme-sweep`, packaged
      smoke on all three platforms, Docker share roundtrip, and an upgrade test:
      a profile created by the last pre-migration release opens with every
      saved diff, snippet, identity and trusted key intact.
- [ ] `/audit`, then the single release (D27).
- [ ] Open the follow-up issue: convert `e2e/` and `scripts/` (D1).

### Iteration 21 — Coverage to 100%

Added 2026-12-13 at the maintainer's request: what the migration left
uncovered is covered, across the whole project.

- [x] Measure the whole of `src/`, not the slices: every TypeScript file and
      every `.vue` component, Electron glue and Infrastructure behind ports
      included. List each file with a gap in statements, branches, functions
      or lines.
- [x] Close each gap with a test that drives behaviour. A branch that no test
      can reach is restructured away, never excused; there is no
      `/* v8 ignore */` and no exclusion added to make a number.
- [x] Glue that only a live app exercises (window, menu, tray, the network
      kill switch) is covered by e2e where a unit cannot reach it, and that
      coverage is counted.
- [x] Coverage floors in `vitest.config.mjs` raised to 100% statements,
      branches, functions and lines over the whole measured set, enforced by
      `npm run check` on ubuntu.
- [x] `npm run check`, `make e2e`, the macOS host e2e and `make theme-sweep`
      green at the close.

**Exit:** `npm run test:coverage` reports 100% on all four measures for
every file under `src/`.

### Iteration 22 — The App shell grouped by domain

Added 2026-12-13 at the maintainer's request: the App shell's TypeScript
files are grouped into folders by what they are about, not left flat.
Measured at the request: `App/Main` 141 files and `App/Preload` 24, none
in a subfolder; `App/Renderer` 338, of which 30 sit in a subfolder.

- [x] Grill the maintainer on the grouping before any file moves, and
      record each answer as a Decision. Open questions: which folders
      (by module served, by feature, by kind such as windows, menus,
      composables), and whether the three processes share one vocabulary;
      whether a folder may hold a single file; whether `Modules/*` are
      also in scope where a layer has grown flat; how a folder is named
      (casing, singular or plural); whether a folder gets an `index.ts`
      or files are imported by path; and how the new boundaries are
      enforced (dependency-cruiser rules between groups, a cap on files
      per folder, or convention only).
- [x] Rename `App/Preload` to `App/WindowApi` (D61) and `App/Main` to
      `App/MainProcess` (D62), and `App/Renderer` to `App/RendererProcess`
      (D63).
      Re-point the build inputs, the tsconfig includes, the
      dependency-cruiser rules, the IPC-adapter list in
      `eslint.typescript.mjs`, the mirrored tests, the docs and the
      glossary.
- [x] Draw the proposed tree for each of `App/Main`, `App/Preload` and
      `App/Renderer` and have it signed off before the move.
- [x] Move files with `git mv` so history follows them, one group per
      commit; behaviour unchanged, tests mirrored to the new paths
      (`check:mirror`), every path-anchored guard re-pointed and shown
      to check the same files as before.
- [x] The enforcement agreed above lands in `npm run check`, so a new
      file cannot be dropped back into the flat root.
- [x] `npm run check`, `make e2e`, the macOS host e2e and
      `make theme-sweep` green at the close.

**Exit:** no flat root in `App/Main`, `App/Preload` or `App/Renderer`
beyond the entries and composition roots the sign-off names, and the
build fails on a file placed outside its group.

## Done criteria

1. No `.js` file under `src/` or `tests/`; `allowJs` is off.
2. Every gate in **Gates** is on at error level with no baseline file left
   except `castAllowlist.ts` and Stryker thresholds.
3. No `Modules/A → Modules/B` import exists; dependency-cruiser proves it.
4. Every IPC channel is a `defineChannel` with Zod schemas; `ipcMain.handle`
   appears only in `Shared/Ipc`.
5. Every module's characterisation suite is green and its mutation score is at
   or above its threshold.
6. A pre-migration user profile opens unchanged; files seal and open in both
   directions against the last pre-migration release.
7. `standards.md` and `CLAUDE.md` describe the code as it now is.
8. Coverage is 100% on statements, branches, functions and lines for every
   file under `src/`, and the floors say so (Iteration 21).

## Risks

| risk                                                                                                | handling                                                                                                                                   |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Limits (complexity 6, 15 statements, depth 2) push parsers and diff algorithms into fragmented code | Pilot on `Spreadsheet`, then the checkpoint. Adjust once, before the limits bind 18 more modules.                                          |
| A crypto refactor that passes tests but changes bytes on disk                                       | Golden files from the current release; cross-version seal/open in Docker in both directions; 90% mutation score; negative tests first.     |
| One release carrying the whole migration                                                            | Full e2e and packaged smoke at every iteration, not only at the end; the upgrade test in close-out; `main` stays releasable (D28).         |
| A bug fix needed in a module that is mid-conversion                                                 | The fix lands on `main` in JavaScript and is ported when `main` is merged into the integration branch (D28).                               |
| A moved directory silently drops a guard                                                            | The re-point checklist in the module loop; each fence proven by a deliberate violation.                                                    |
| Zod's `new Function` fast path under the CSP                                                        | `jitless` configured once in each process entry, with a test that asserts no CSP violation is reported at startup.                         |
| Pinia stores becoming pass-through boilerplate                                                      | Accepted cost of D12; the store's job is reactivity only. Reviewed at the pilot (Spreadsheet has little store) and again after `Snippets`. |
| Agent drift over 20 iterations                                                                      | One iteration per session, Exit lists, **Findings** log, and gates that fail rather than conventions that are remembered.                  |
| Tool versions moved since this plan was written                                                     | Every **VERIFY** is checked in Iteration 0 and recorded.                                                                                   |

## Docs impact

| doc                                                      | goes stale?     | when fixed                                                                  |
| -------------------------------------------------------- | --------------- | --------------------------------------------------------------------------- |
| `docs/standards.md`                                      | yes, most of it | rule 2 audits in Iteration 0; full rewrite in Iteration 20                  |
| `CLAUDE.md`                                              | yes             | Iteration 20; a "migration in progress — read the plan" line in Iteration 0 |
| `docs/architecture.md`, `ipc-security.md`, `security.md` | yes             | paths as modules move; full pass in Iteration 20                            |
| `README.md`                                              | yes             | Iteration 20                                                                |
| `.claude/skills/{implement,validate,audit}`              | yes             | Iteration 20                                                                |
| `docs/glossary.md`                                       | grows           | each module adds the terms its value objects use                            |

## Findings

Each iteration appends what it verified, what surprised it and any score it
recorded, dated.

### Iteration 0 — 2026-12-10

**Done.** Every checklist line is ticked, and CI run 48629509202 on commit
`bcef92fe` is green: ubuntu, windows, the packaged smoke and all 12 e2e
shards. The first run failed on Windows only, in knip: it cannot resolve
Vite's root-relative script tags in the two renderer HTML files there, so
`knip.jsonc` lists them under `ignoreUnresolved`. dependency-cruiser's paths
were forward-slash on Windows, as the cycle keys need.

#### Audits

Recorded in `docs/standards.md` rule 2. The tree carried 19 `npm audit`
advisories before and carries 19 after; the lockfile gained no install script
and no deprecation; `zod` is the only package added outside `dev`.

- **StrykerJS 10.1.1 fails as published; installed with an override.** The
  maintainer chose the `qs` override on 2026-12-10. With it `qs` and
  `typed-rest-client` audit clean; the total is 21 because Stryker's two
  packages inherit the `minimatch` advisory already in the tree.
  `npm run mutate -- src/main/sealingTtl.js` scored 90.63% (29 killed, 3
  survived) in 25 seconds. What was found: `@stryker-mutator/core` depends on
  `typed-rest-client ~2.3.0`, which pins `qs@6.15.1` exactly: four moderate
  advisories (GHSA-q8mj-m7cp-5q26, GHSA-x5fp-wj9c-mxmx, GHSA-4mjr-xmp4-gh2g,
  GHSA-6pq8-jhm2-2vcw) that `npm audit` can only clear through an `overrides`
  entry. That HTTP client is reached by the dashboard reporter and by
  `stryker init`. Separately, every run starts a TCP log server with
  `listen()` and no host, so it binds every interface.
- **Zod 4.6.7 passes.** Zero dependencies, no network, no install script.
  It reaches the `Function` constructor in three places, always through
  `const F = Function`, which `no-new-func` cannot see: `util.allowsEval`,
  `Doc.compile` (the object fast path) and the opt-in `zod/compile` entry.
  Measured with `Function` instrumented: three constructions by default, one
  (the probe) when construction throws as it does under the CSP, and **zero
  with `z.config({ jitless: true })`**. `import 'zod/compile'` is banned for
  `.ts` through `no-restricted-syntax`.
- The native binaries (`oxlint`, `oxc-parser`, `oxc-resolver`) were not
  read as source. `npm run check` passes in a container started with
  `--network none`, which shows no gate needs the network; it does not show
  that none attempts it.

#### VERIFY results

| claim in this plan                                          | found                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "the current TypeScript major"                              | **Wrong.** `latest` is 7.0.2, which has no JavaScript compiler API. `typescript-eslint` 8.75 peers on `>=4.8.4 <6.1.0` and `vue-tsc` needs the API too. Installed `~6.0.3`. `@typescript-eslint/typescript-estree` already names a `@typescript/native` peer, so a move to 7 is upstream's to announce.                |
| each tool supports ESLint 10                                | `typescript-eslint` 8.75 (`^10.0.0`), `eslint-plugin-unicorn` 80 (`>=10.4`), `eslint-plugin-vue` and `eslint-plugin-sonarjs` (already in use): yes. `eslint-plugin-oxlint` has no ESLint peer and loads under 10.14.                                                                                                   |
| each tool supports Vitest 4                                 | Only the Stryker runner depends on it (peer `vitest >=2.0.0`); it ran a mutation pass under Vitest 4.1.12.                                                                                                                                                                                                             |
| `z.config({ jitless: true })`                               | Exists under that name (`$ZodConfig.jitless`).                                                                                                                                                                                                                                                                         |
| `unicorn/no-array-for-each`                                 | **Does not exist** in v80; it is `unicorn/no-for-each`. Plan corrected.                                                                                                                                                                                                                                                |
| every other rule this plan cites                            | Present and not deprecated in the installed versions: the 22 `@typescript-eslint` rules, the 15 core rules, `sonarjs/no-collapsible-if` and `cognitive-complexity`, `unicorn/no-negated-condition`, `prefer-ternary` and `filename-case`, `vue/block-lang`, `define-props-declaration` and `define-emits-declaration`. |
| `vue-tsc` `strictTemplates`                                 | Exists in 3.4.1 under `vueCompilerOptions`; an unknown prop and an unknown component both fail.                                                                                                                                                                                                                        |
| electron-vite, Vitest and `@vitejs/plugin-vue` handle `.ts` | Yes, with no config change beyond Vitest's `include`. A throwaway `.ts` imported from `.js` in main, preload and renderer, plus a `lang="ts"` component, was built, tested, packaged (`--linux dir`) and passed the packaged smoke; then removed.                                                                      |

#### Corrections made to this plan

1. `noEmit` cannot be combined with project references (TS6310). Each project
   uses `emitDeclarationOnly` into `node_modules/.cache/tsc/`.
2. A project whose `include` matches nothing fails with TS18003. Each project
   sets `"files": []` beside its `include`; files are picked up as they appear.
3. One command, `vue-tsc -b`, replaces "`tsc -b` and `vue-tsc`". Plain
   `tsc` skips `.vue` and cannot resolve an import of one, and the two would
   rewrite each other's build info.
4. A sixth project, `tsconfig.tooling.json`, covers `eslint-rules/`.
5. `@types/node` and `@typescript-eslint/utils` are direct devDependencies.
   Both were already in the tree; the configs and the plugin name them.
6. `engines` is Node `>=22.18`: `eslint.config.mjs` imports the plugin as
   TypeScript, which Node strips natively from 22.18. unicorn alone needs 22.13.
7. Iteration 0 delivers seven `naming/*` rules, not "all but one": this plan
   listed `filename-matches-export`, `single-export` and
   `domain-term-in-glossary` under both iterations, and they stay in Iteration 1.
8. `structure-baseline.json` is replaced by `scripts/lib/knownCycles.mjs`,
   which keeps the rule that a vanished cycle fails; dependency-cruiser's own
   known-violations file has no such check.
9. CI also triggers on the integration branch, or its pull requests (D28) would
   run nothing.

#### Baselines recorded

| ratchet            | count                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `jsRemaining.mjs`  | 867 files: 493 under `src/`, 374 under `tests/`                                                                                                   |
| `namingDebt.mjs`   | 5,354 violations in 769 files (`.js` and legacy `.vue`); 4,284 in 723 once D37's allowlist applied                                                |
| `knipBaseline.mjs` | 87: 84 unused exports, 1 duplicate export, 1 unlisted dependency (`@vue/compiler-sfc`), 1 unused dependency (`zod`, until Iteration 1 imports it) |
| `knownCycles.mjs`  | 4, identical to the old baseline                                                                                                                  |

Naming debt by rule, at first measurement (5,356): identifier shorter than
three characters 4,160; banned word 690 (`res` 207, `value` 88, `list` 74,
`result` 73, `data` 59, `item` 51, `base` 45, `cb` 27, `handle` 18);
sync function named for I/O 165; boolean function not named as a question 157;
`get*` 85; bare modifier 76; banned word in a file name 14; mutator returning
a value 6; async function named for pure work 3.

#### What the gates were seen to do

- Rule tests: 156 pass. With every rule's `create` replaced by a no-op, all 74
  failing fixtures fail and none of the 75 passing fixtures does.
- A bad `.ts` fixture under `src/Modules/Probe/` (written, checked, removed)
  tripped 55 of 55 expected ESLint rules, all 12 compiler checks including the
  `lib` split, oxlint, the `.vue` rules and `strictTemplates`, `jsRemaining`
  and knip.
- In a scratch tree, a module using every allowed import gave zero
  dependency-cruiser violations, and one violation per rule fired all 13 rules.
- `pre-commit`, from a shell with no Node on `PATH`, refused a bad `.ts`, a
  new `.js`, a new naming violation in legacy `.js`, unformatted TypeScript,
  and a machine with no Node at all. `pre-push` to a scratch bare repository
  passed a clean tree and refused a type error.
- `npm run check` exits 0 in the Linux container, on Node 22.23.4, with and
  without a network.

#### What Iteration 1 should not trust

1. **`src/Shared` cannot be created while `src/shared` exists.** macOS and
   Windows disks are case-insensitive, so the two are one directory there and
   two on Linux CI. The same holds for `tests/Shared` and `tests/shared`.
   Either `src/shared` moves first (the two-step `git mv`), or the new
   directory takes another name until Iteration 19.
2. **A `.ts` file cannot import a legacy `.js` file outside its project**
   (TS6307, a rule of `composite`). The tests project includes
   `scripts/lib/**/*.mjs` for this reason. Characterisation suites will import
   `src/**/*.js`: adding that glob to `tsconfig.tests.json` was tried and
   compiles clean in three seconds. New code under `src/Modules` that imports
   legacy JavaScript needs the same answer per project, or a `.d.ts`.
3. **An unused positional parameter has no legal name.** `noUnusedParameters`
   wants `_event`; naming-convention forbids the underscore. An IPC handler's
   `(_event, request)` is the first place this bites. It needs a decision.
4. **`MIN_IDENTIFIER_LENGTH = 3` rejects `id`, `t` (vue-i18n), `ok`, `fs`
   and `z` as a declared name**, and is 78% of the naming debt. An imported
   `z` passes because import bindings are not checked.
5. **Rules that are narrower than their one-line description:**
   `reader-does-not-mutate` knows a reader by `read*`/`find*`/`list*`/`to*`,
   a question prefix or a `get` accessor, not by "noun phrase", and sees
   assignment, not a mutating call such as `push`. `io-verb-is-async`
   recognises a port only with type information, as a type declared under a
   `Ports/` directory. `no-bare-modifier` uses a word list and an `-ed`
   ending. Without type information the predicate rule infers a boolean from
   the returned expressions, which is how legacy `.js` is measured.
6. **`vocabulary.ts` holds lists this plan did not print**, added so the rules
   could be written: `LEADING_ONLY_SEGMENTS`, `SHORT_NAME_ALLOWLIST`, the four
   prefix and verb lists, `BARE_MODIFIERS` and `PARTICIPLE_LOOKALIKES`. They
   want the sign-off D15 asks for.
7. **The naming-convention table cannot say "a Zod schema ends in `Schema`".**
   It allows PascalCase for a const named `*Schema`; the reverse needs type
   information and a plugin rule.
8. **The import table is thinner than real code.** As written, Renderer may
   import only `vue`, `pinia` and `@vue/*`: not `vue-i18n`, not Monaco.
   Preload has no allowance for `electron` as an npm import because only
   paths under `src/` are checked there. Shared's own sub-layers are not
   ruled at all.
9. **The tsconfig table does not place `Shared/Ipc` or `Shared/I18n`.**
   `Shared/Ports` was put in the domain project, a module's `index.ts` in
   main and its `renderer.ts` in renderer; all three are guesses.
10. **`max-nested-callbacks` is off for tests.** `describe` → `it` → one
    callback is already three deep. D25 exempts tests from "size and statement
    caps"; counting this as one of them is a reading, not a ruling.
11. **`.vue` files are not on the `jsRemaining` list.** The 205 legacy
    components are JavaScript too, and nothing counts them down. The typed
    rules reach a `.vue` only under `src/Modules`, `src/Shared` and `src/App`.
12. **oxlint lints `.ts` only.** Its default rules report 15 findings on
    existing JavaScript, so legacy files are outside its scope rather than
    exempted rule by rule.
13. **`isolatedModules` has no finding of its own here**; `verbatimModuleSyntax`
    reports the same mistakes first (TS1484, TS1205).
14. **An inline `eslint-disable` is not banned in `.ts`.** The naming-debt
    measurement ignores them; ordinary lint does not.
15. **Two comments under `src/` still name `check-structure.mjs` as the cycle
    guard** (`src/main/shareExport.js`, `src/main/i18n.js`). Iteration 0 may
    not touch `src/`.
16. **Five files in Prettier's scope are not formatted today**, so
    `pre-commit` refuses a commit that touches one until it is formatted.
17. Windows was unproven when this was written; CI has since run (above).
18. `docs/standards.md` gives the coverage floors as 93/86/92/95;
    `vitest.config.mjs` enforces 95/88/95/96.

### Iteration 1 — 2026-12-10

**Done.** Every checklist line is ticked; `module-map.md` was signed off by
delegation (D46). CI run 48641421379 is green on every job.

#### What was built

- `src/shared` and `tests/shared` are now `shared-legacy` (D35). The longer
  path made Prettier re-wrap five files; `src/main/share.js` lost five
  narrating comment lines so it stays at its 504-line legacy cap, and its
  function entry ratcheted down from 177 to 176.
- `src/Shared/Kernel`: `Result`, `ok`, `err`, `DomainError`, `assertNever`,
  `Brand`, `brandOf`, `KeyMaterial`, and `z`.
- `src/Shared/Ipc`: `defineChannel`, `resultSchema`, `route`,
  `registerChannels`, `channelApi`, `BadRequestError`.
- `src/App/Main` (`composeMain`, `startModules`) and `src/App/Preload`
  (`channels`, `composePreload`), called from the legacy entry points.
- `hash:text` is the first channel through the registrar
  (`src/Modules/TextTools/Contract`, `Infrastructure/hashTextRoute.ts`).
  `e2e/ipc-registrar.spec.mjs` was written against the old handler, passed,
  and passes unchanged against the new one, with a fourth test that loading the
  window reports no CSP violation.
- The ten remaining plugin rules, 248 rule tests in all. With every rule
  neutered, all 112 failing fixtures fail and none of the 129 passing ones does.
- `npm run check:mirror`: a class under `src/` with no test at the mirrored
  path fails.

#### Verified

- **Zod reaches the `Function` constructor nowhere under jitless**, measured
  again inside Vitest (`tests/Shared/Kernel/z.test.ts`) with construction made
  to throw. `import … from 'zod'` is a lint error outside
  `src/Shared/Kernel/z.ts`, so a schema cannot be built before the flag is set.
- **Zod bundles into the sandboxed preload**: `build/preload/index.js` has no
  `require('zod')` once `externalizeDepsPlugin` excludes it.
- **A `.ts` file never had to import legacy `.js`.** The legacy entry point
  hands its implementations to `startModules`, so TS6307 did not arise. This
  is the pattern for every module until its own infrastructure exists.
- New TypeScript is in the coverage set (`src/Shared`, `src/Modules`,
  `src/App`): 95.72 / 89.14 / 96.54 / 96.81 against floors of 95 / 88 / 95 / 96.
- `npm run check` exits 0 in the Linux container.

#### What the next iteration should not trust

1. **`hash:text` now refuses text over 16 MiB**, where the old handler hashed
   any length. Hard rule 6 asks for a cap; the number is a guess.
2. **`window.api.hashText` still returns bare digests.** The preload unwraps
   the `Result` so the legacy `ToolHash.vue` keeps working; the unwrapping line
   goes when TextTools converts. Until a renderer file is TypeScript, nothing
   uses the typed `ModuleApi`.
3. **Four legacy files were edited to hand one channel over**:
   `src/main/hashTools.js`, `src/main/index.js`, `src/preload/index.js` and
   `electron.vite.config.mjs`. D2 says a change to a `.js` file converts its
   module; these are the wiring the Iteration 1 exit requires and convert
   nothing.
4. **`src/main/index.js` is at exactly 250 lines.** The next module cannot add
   a line there; `startModules` is where its ports go.
5. **A route's handler receives the request and nothing else.** A channel that
   needs the calling window (`event.sender`) needs the `route` signature
   extended; no such channel has been converted.
6. **The new rules are syntactic where the plan reads as semantic.**
   `result-at-boundary` wants a literal `resultSchema(…)` inside
   `defineChannel({…})`. `channel-requires-schema` matches the names `ipcMain`
   and `ipcRenderer`. `constructor-injects-interfaces` and
   `no-new-in-application` decide by import path, and the latter lets any
   built-in through, `new Date()` included. `no-inferred-duplicate` flags every
   interface and object-literal type in a `Contract`. `filename-matches-export`
   applies under `src/` only; `eslint-rules/` is not held to it.
7. **dependency-cruiser now cruises `tests/` as well**, because its orphan rule
   knows nothing of entry points and reported every file only a test imports.
   knip remains the real check for unused files.
8. **The module map leaves 82 files to be settled per module**, after 35 that
   span four or more modules went to `App` as shell. They are
   the files that import from several modules, and so the places D22 will bite:
   `SettingsDialog.vue`, `HomePanel.vue`, `App.vue`'s children, the stores that
   form the four known cycles. Each needs splitting, or a port in `Shared`.
9. **`e2e/snippet-file.spec.mjs` failed once in CI** (run 48639447420, "the File
   menu saves the snippet in front as a file too") and passes 6 of 6 locally on
   this commit and on the one before it. Its `expect.poll` callback throws when
   the file is not written yet. It did not recur on the next run (48641421379,
   green on every job). Treated as intermittent, not fixed.

### Iteration 2 — 2026-12-11 (pilot: `Spreadsheet`)

#### What was built

- `src/Modules/Spreadsheet`: 85 files, 2,400 lines, from 16 `.js` files of 1,641
  lines and two components. Thirteen classes (five XML sinks, `InflationPolicy`,
  `TolerancePolicy`, `CellDisplayFormatter`, `CellMetaFactory`,
  `SheetDiffFactory`, `DelimitedParser`, `WorkbookReaderService`, `XlsxError`);
  the rest are functions and types, one per file (D34).
- `src/Shared/Ui`: `AppIcon.vue`, the icon map, `usePopover`,
  `useBackdropClose`, and `CustomAttributes.d.ts`.
- 27 `.js` files left `jsRemaining` (862 → 835).
- Legacy callers (`main/files.js`, `adapters/index.js`, `stores/diffStore.js`,
  `utils/changeRegister.js`, `composables/useSpreadsheetDiff.js`,
  `SpreadsheetDiffViewer.vue`, `SheetTabBar.vue`) import the module's `index.ts`
  or `renderer.ts`.

#### Scores and checks

| check                                               | result                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| characterisation suite                              | 293 cases. Written against the legacy code, frozen at `d00ec741`, and green against the new code with one file changed: `subject.ts`, the binding.                                                                                                                                                                                                                                                                                 |
| mutation, legacy code, characterisation suite alone | **92.35%** over the 16 files (1,834 of 1,986; bar 80%)                                                                                                                                                                                                                                                                                                                                                                             |
| mutation, new code, full suite                      | **95.27%** over `src/Modules/Spreadsheet` (1,812 of 1,902; bar 80%). Lowest files: `columnIndexOf` 72.7%, `mapFormulaReferences` 84.0%, `SheetParser` 84.4%. `stryker.config.mjs` has one `break` for every run, so the score is recorded here and not yet enforced per module.                                                                                                                                                    |
| `npm run check`                                     | green: `check:static` exit 0; 5,678 tests; coverage 95.88 / 89.59 / 96.74 / 96.92 against floors of 95 / 88 / 95 / 96; build in the container                                                                                                                                                                                                                                                                                      |
| e2e                                                 | `make e2e`: 825 passed, 4 skipped (the macOS-gated specs). `spreadsheet.spec.mjs` and `csv-grid.spec.mjs` also on the macOS host: 13 of 13.                                                                                                                                                                                                                                                                                        |
| theme sweep                                         | `make theme-sweep`: 6,040 measurements across 20 themes, all above their floors, once the sweep itself was repaired. It had three stale steps and failed the same way on `94771da6`: it closed Settings with Escape, which Settings ignores; it opened Trusted Keys from a menu item that is now a sidebar tab; and it waited for a class the Claude proposal bar no longer has. It still has no surface for the spreadsheet grid. |

#### A bug the characterisation found

`parseDelimited` looped forever on a quote in the middle of an unquoted field
(`5" pipe`): `runEnd` stopped on the quote without consuming it. Two such
`.csv` files side by side froze the renderer in the delimiter sniff. Fixed in
the legacy code first, with a test seen to hang (`097ef22f`), before the suite
was frozen.

#### Decisions taken with the maintainer (2026-12-10)

1. **A module's Infrastructure may import npm packages named for it** in
   `.dependency-cruiser.mjs` (`INFRASTRUCTURE_PACKAGES`: `Spreadsheet` has
   `fflate` and `saxen`). A module with no entry may import none. Domain and
   Application stay package-free. This corrects the import table, which allowed
   Infrastructure `electron` and nothing else.
2. **Commits stay local**, for this iteration and every later one (D47): one
   branch (`refactor/ts-spreadsheet-pilot`), no push, no PR.
3. **Four legacy files went to `Shared/Ui` in this iteration**, because a
   module's renderer may import nothing legacy and no iteration owns `Shared`.

#### Pilot report: where a limit forced a worse design

1. **The boolean-prefix rule cannot express a file format.** The sheet shape
   main sends and saved comparisons hold has `hidden`, `truncated` and, per
   cell, `e` and `dt`. None can be declared in a TypeScript type, even as the
   literal `true`. The only way to state them is a Zod schema, whose keys the
   rule does not read. So the format lives in `Contract/WireSheetSchema.ts`,
   Domain has its own names (`isHidden`, `isError`, `isTemporal`), and two
   mappers sit at the edges. Costs: every diff copies each sheet's cell extras
   (up to 100,000 small objects), and the schema is never parsed at run time
   because nothing validates a sheet today. The same rule renamed a diff field
   (`hidden` → `isHidden`) and a prop (`show-formulas` →
   `is-showing-formulas`) that legacy `Comparison` code reads.
2. **`class-methods-use-this` turns a stateless port into a function.** Both
   ports are function types (`InflateArchive`, `ScanXml`) and both adapters are
   functions. A sink method that does nothing cannot exist either, so
   `XmlSink`'s four methods are optional. "Classes behind interfaces" (D4)
   yielded 13 classes and 72 function and type files.
3. **A predicate may not record what it decided.** The archive filter both
   admits an entry and adds it to a running total. The question-name rule and
   `reader-does-not-mutate` together forbid that as one method; it is
   `weigh()` then `hasRefused()`.
4. **Complexity 6 counts `??` and `?.`.** `noUncheckedIndexedAccess` forces
   `?? 0` on every table read, so the alignment table needed a helper whose
   only job is to hide three of them. `cellValueOf` sits at exactly 6 with five
   cell types; a sixth needs a lookup table. `SheetParser.open` was split in
   two for five element names. None of these reads better for it; none is bad.
5. **One function per file is 65 files in `Domain`.** Nothing forced a wrong
   design, but a reader now opens `editSteps`, `oneSidedSteps`,
   `positionalSteps`, `gapEntries`, `pairedRow`, `oneSidedRow`, `rowKeys`,
   `rowSignature` and `alignRows` to follow what was one 214-line file.
6. **The legacy adapter interface cannot be written in TypeScript**: its
   methods are `matches` and `sameContent`, both booleans without a question
   name. The registry object stays in legacy `adapters/index.js` and is built
   from this module's `isWorkbookFile`, `workbookComparable` and
   `isSameWorkbook`. `Comparison` will have to rename that interface.
7. **File cap 200** split the 412-line icon map into five group files. The
   grouping is a judgement the data did not ask for.
8. **A file named after a type and one named after a function can collide.**
   `ComparableCell.ts` and `comparableCell.ts` are one file on macOS and
   Windows and two on Linux. D24 with D34 produces such pairs naturally;
   nothing catches one. The type is `TaggedCell` here.
9. **An untyped library's exports are held to this repo's names.** `saxen`
   exports `Parser`: a `declare class` fails the role-suffix rule and a
   `const` fails camelCase. It is declared under another name and exported
   under an alias.

Limits that cost nothing: 30 lines and 15 statements per function, depth 2,
three parameters (an options object each time), class size, constructor
dependencies, `no-param-reassign`.

#### Pilot report: vocabulary

- **No role suffix fits an object that accumulates and then answers**: the five
  XML sinks are `*Parser`, which is close; a `Builder` or `Sink` would be
  exact. An algorithm object (`RowAligner`) has no suffix either, which is why
  alignment is functions.
- **`value`** is the word a spreadsheet cell has. It became `shown` and `cell`.
  `CellValue` stands because the ban is on a leading segment.
- **The `-ed` rule** refused about a dozen helper names, most in tests:
  `padded`, `filled`, `tagged`, `keyed`, `dated`, `marked`, `swapped`,
  `numbered`, `formatted`, `normalised`, `shared`, and the interface method
  `decoded`. Each rename was fine; `expected` as a boolean test parameter
  became `isFrom1904`.
- **`data`** refused `DataAttributes` for HTML `data-*` attributes.
- **`read*` must be async**, so a synchronous reader's method is `parse` and
  the module's entry is `parseXlsx`.
- **The minimum length of 3** refused `at` and `_` in callbacks, nothing else.
- **Tests carry every naming rule and the cast ban.** The suite feeds loosely
  typed and malformed input on purpose, so `subject.ts` is on the cast
  allowlist, and stays there. oxlint's `consistent-function-scoping` hoisted
  17 test helpers out of their `describe`.

#### Gates this iteration found blind or broken

1. **The raw-text guard read a TypeScript component as clean.** Its ESLint
   config could not parse `<script setup lang="ts">`, and the script counted
   only `no-raw-text` messages, so a parse error was zero findings. It also
   scanned `src/renderer/src` alone. It now parses typed components, scans
   `src/Modules`, `src/Shared` and `src/App`, and fails on a file it cannot
   parse. Seen to fire on a planted label in `SpreadsheetGrid.vue`.
2. `check:naming` crashed on a typed `.vue`; the legacy scan now leaves the new
   layout to `eslint.typescript.mjs`.
3. `tests/main/mail.test.js` walks the mail module's import graph for sockets
   and assumed `.js`; it follows `.ts` now, and fails on an import it cannot
   resolve.
4. The renderer's `no-restricted-imports` fence covered `src/renderer` only; it
   now covers `Modules/*/Renderer`, `Modules/*/renderer.ts`, `Shared/Ui` and
   `App/Renderer`.
5. `tests/scripts/eslintFence.test.js` named a path that moved and would have
   kept passing.
6. `strictTemplates` refuses every `data-*` attribute and does not know `$t`.
   `Shared/Ui/CustomAttributes.d.ts` declares both for every typed template.
7. `stryker --mutate` splits its argument on commas, so a brace glob is cut in
   two without a word: the first legacy run mutated 8 of the 16 files. List
   each file.
8. `tsconfig.tests.json` now includes `src/**/*.js` (Iteration 0, finding 2),
   and `MUTATE_SUITE` narrows a mutation run to one suite.

#### How long each loop step took

Agent wall-clock, one session, from 23:21 to the end of verification.

| step                                              | minutes | note                                                                                                                      |
| ------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1 inventory                                       | 8       | most of it reading the plan and the 21 files                                                                              |
| 2 characterise                                    | 20      | 293 cases; 9 expectations of mine were wrong and were corrected to what the code does                                     |
| 3 prove                                           | 6       | three mutation runs of about a minute each, 17 cases added for survivors                                                  |
| 4 freeze                                          | 1       |                                                                                                                           |
| 5–7 contract, domain, application, infrastructure | 14      | about a third of it meeting lint                                                                                          |
| 8 renderer                                        | 4       | plus 7 for the four `Shared/Ui` files, done in parallel                                                                   |
| 9 wire and delete                                 | 6       |                                                                                                                           |
| new unit tests                                    | 8       | 165 cases in 23 files                                                                                                     |
| 10 verify                                         | 35      | of which the mutation run 13, `make e2e` 17 with an image rebuild, and 10 finding that the theme sweep was already broken |
| 11 sweep                                          | 3       | 176 comment lines to 101                                                                                                  |

#### What the next iteration should not trust

1. **This module has no channel, so the pilot did not exercise `defineChannel`
   or the composition roots.** Its main surface is a function the legacy
   `files.js` imports from `index.ts`, the reverse of Iteration 1's direction.
   `Comparison` must own the file-read channel and reach the reader through a
   port in `Shared/Ports`.
2. **`WireSheetSchema` is not enforced anywhere.** A sheet from a saved or
   received comparison reaches the diff unvalidated, as it always did. Hard
   rule 6 wants it parsed where `Vault` and `Sharing` read it; no module can
   import another's contract (D22), so where the schema lives is open.
3. **Knowing changes of behaviour**: a sheet diff's `hidden` is `isHidden`; the
   reader takes a `Uint8Array` and no longer coerces an `ArrayBuffer` (its one
   caller passes a `Buffer`); the delimited parser no longer stops a run at a
   quote (same output); `xlsxAdapter` and `csvAdapter` are gone.
4. **`readXlsx`'s post-inflation check cannot be reached with `fflate`**, which
   sizes its output from the header. Its mutants survive in both runs; a unit
   test with a lying inflater covers it in the new code.
5. **`make theme-sweep` has no surface for the spreadsheet grid**, so a visual
   change there is still unmeasured across the themes. It rots when it is not
   run: three steps were stale by this iteration.
6. `docs/roadmap.md` still names `SpreadsheetGrid.vue` at its old place in a
   diagram.

#### For the checkpoint

- Keep or relax the boolean-prefix rule for a declared wire or file format
  (a written exception list, as D39 has for `ok`), or accept a schema and two
  mappers per format.
- Whether `class-methods-use-this` should ignore a class that implements an
  interface, so a stateless adapter can be a class.
- A role suffix for an accumulator (`Builder` or `Sink`).
- Whether `??` and `?.` should count toward complexity 6.
- Whether tests keep the `-ed` and length rules.
- A lint rule for two filenames that differ only in case.

### Iteration 3 — 2026-12-11 (`TextTools`), slices B and A

Slice C, the renderer, is not started. The iteration is not done until it is.

#### What was built

- **Slice B.** The 21 pure utilities are 101 `Domain` files and 12 `Renderer`
  files under `src/Modules/TextTools`, from 2,195 lines of JavaScript. Six
  classes: `TextSelection` (a glossary term), `XmlValidator`, `RegexWalkBuilder`,
  and the abstract `BlockParser` with `JiraParser` and `MarkdownParser`. The
  rest are functions, constants and types, one to a file. 42 `.js` files left
  `jsRemaining` (835 → 793).
- **Slice A.** `crypto:encryptText`, `crypto:decryptText`,
  `crypto:decryptTextRaw` and `hash:file` are channels with schemas, served
  through the registrar beside `hash:text`. `TextCryptService` holds the
  passphrase tool behind two ports: `KeyDeriver`, lent by the legacy
  `main/kdf.js` until `Vault` converts, and `TextCipher`, implemented by
  `NodeCipherGateway`. The picker, `stat` and the file hash are lent the same
  way through `App/Main/startModules.ts`. Four more `.js` files left
  `jsRemaining` (793 → 789).
- **What the legacy renderer still calls** goes through
  `App/Preload/legacyTextToolsApi.ts`, which answers the five `window.api`
  members in their old shapes. It goes when `EncryptDecryptDialog.vue` and
  `ToolHash.vue` convert.

#### Scores and checks

| check                                   | slice B                                                                                                                                                                                                                            | slice A                                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| characterisation suite                  | 445 cases, frozen at `193f784c`; green on the new code with `subject.ts` alone changed                                                                                                                                             | 84 cases, frozen at `b3caa36e`; green on the new code with `mainSubject.ts` alone changed                                                                   |
| mutation, legacy code, that suite alone | **93.79%** (2,780 of 2,964). Lowest: `markdownRender` 88.59, `jiraRender` 88.83, `uuid` 89.71                                                                                                                                      | **84.21%** (192 of 228). `textTools.js` 59.26: see below                                                                                                    |
| mutation, new code, full suite          | **95.49%** (2,817 of 2,950). Lowest: `toCanonicalUuid` 76.47 and `stringifyXml` 75.00, both raised afterwards by a test and by deleting a dead guard; `base64Decode` 77.78, whose survivors pad input that `atob` already forgives | **91.70%** (221 of 241). Lowest: `DecryptTextRawChannel` 66.67, its length caps                                                                             |
| `npm run check`                         | `check:static` exit 0; 5,914 tests with both slices in the tree; coverage 95.97 / 89.78 / 96.92 / 96.97 on slice B alone, against floors of 95 / 88 / 95 / 96                                                                      | as left                                                                                                                                                     |
| the commit alone                        | slice B checked out by itself: 5,891 tests, types, lint and every ratchet clean                                                                                                                                                    | —                                                                                                                                                           |
| e2e                                     | `make e2e`: 825 passed, 4 skipped                                                                                                                                                                                                  | `make e2e`: 825 passed, 4 skipped, and four new specs in `e2e/text-crypt.spec.mjs`, which is the first to drive the encrypt dialog through the real preload |

#### Bugs the characterisation found

Both fixed in the legacy code first, each with a test seen to fail (`fdac40b6`).

1. `$.toString` in the JSON tool matched `Object.prototype`'s function: the
   child step asked `key in node`.
2. `formatAs('toString', …)` answered `{ ok: true, text: '[object Object]' }`.
   No caller can send that type today.

One left as it is, and written down: a zero-width match in the regex tester
can split the subject between the two halves of a surrogate pair (`x*` over an
emoji), and each half is then drawn in its own span. The exec loop that does it
is the legacy one, kept so the suite stays frozen.

#### Decisions taken without the maintainer, for review

1. **What needs a browser API is `Renderer`, and takes nothing else with it.**
   `base64*`, `byteLength`, `parseJwt`, `parseXml` and the five UUID generators.
   The UUID layouts (`uuidV1From`, `uuidV6From`, `uuidV7From`, `stampUuid`) are
   `Domain` and take their random bytes as an argument, so each is tested
   against fixed bytes. `url`, `hash`, `xml` paths, `epoch` and `jwtClaims`
   compile in `Domain` as they are; the inventory guessed otherwise.
2. **The block tree has two types.** A parser gives a strict `Block`; a
   serialiser takes a `BlockDraft` whose every field may be missing, because
   `domToBlocks` reads a DOM in the middle of an edit and the suite pins that
   tolerance.
3. **Text-crypt refusals cross as codes**, and the dialog says them from the
   catalogue (`textCrypt.*`, six keys, the release's wording to the letter). A
   checksum's failure still crosses as the file system's own message, which is
   what the panel has always shown.
4. **Requests are capped**: 16 MiB of plaintext, 32 MiB of blob or ciphertext,
   4,096 characters of passphrase, 256 of key or IV. Past a cap the request is
   refused as `bad-request`, which the dialog does not catch.
5. **`algorithm` stays in the encrypt request** as the one literal it may be,
   so a request naming another is refused as it was, not silently encrypted.

#### Where a limit or a rule cost something

1. **A renamed field has no compiler on the legacy side.** `valid`, `pinned`,
   `ordered`, `task`, `checked`, `value`, `base`, `truncated`, `capped`,
   `match`, `expired` and `notYetValid` each had readers in `.vue` and `.js`
   files that nothing type-checks. They were found by `grep` and by the three
   legacy test files that failed. e2e passed, which is the only other net.
2. **`diffStore.js` is at its exact size cap**, so its format hint keeps the
   legacy `valid` and is mapped on the way in, in three lines that replace
   three.
3. **A form id that is a past participle cannot be a key of a function table.**
   `braced` is a UUID form; the table is a `Map` so the key is a string and not
   a callable's name.
4. **`iv`, `tz`, `at` and `ms` are too short**, so a local is `vector` or
   `nonce`, a parameter `zone` or `moment`. As property names they stand.
5. **`ListEntry` is refused** (`list` leads no name), so a list's entries are
   `BulletEntry` whether or not the list is numbered.
6. **A constant registry is one file per constant**: `tools.ts`,
   `maxRecentTools.ts`, `toolDialogSize.ts`, `toolDialogKey.ts`,
   `toolGroups.ts`, `regexFlags.ts`, `regexLimits.ts`. The four regex limits
   became one object so they are one file.

#### Gates this iteration found blind or broken

1. **`check:i18n` never read a `.ts` file.** A key named only in TypeScript
   counted as unused, so the move of the toolbar and tool registries failed it
   with 63 "unused" keys. It reads `.ts` now. It would also have passed an
   unknown key in TypeScript without a word.
2. `vitest.config.mjs` named `src/main/textCrypt.js` in its coverage set; a
   listed file that is gone is skipped silently. Removed.
3. `tests/scripts/eslintFence.test.js` named `utils/tools.js` again, the same
   trap as in the pilot: it asks ESLint for a path's config, and a path that no
   longer exists still has one.
4. Stryker's per-test coverage skipped a test that asserted on what earlier
   tests had done (the picker's requests). The mutants it guarded survived
   until the test made its own call.

#### What the next slice should not trust

1. **Slice C's components were edited by hand to the new names and are still
   JavaScript.** `ToolRegex`, `ToolUrl`, `ToolEpoch`, `ToolJwt`, `ToolHash`,
   `ToolBase64`, `ToolUuid`, `ToolTiles`, `HomePanel`, `JiraInline`,
   `JiraRendered` and `domToBlocks.js` read fields that only e2e checks.
2. `types.js` still declares `JiraBlock`, `JiraInlineNode` and `MarkupAction`
   with the old field names. They go with slice C.
3. A request over a cap, or an encrypt over 16 MiB, reaches the dialog as a
   thrown `bad-request` and so as the error report, not as a sentence.
4. `import * as kdf` in `main/index.js` lends the whole module, so knip now
   counts `SCRYPT_KEYLEN` as used.
5. The mutation run on new code takes about 20 minutes for slice B: a mutant in
   a module-level constant runs the whole suite.

#### Slice C groundwork — 2026-12-11

Two commits ahead of the module's renderer, each green alone.

- **The catalogue is in `src/Shared/I18n`** (D52). `en.json` and `en-XA.json`
  moved as they are; `createTranslator`, `allMessages`, `isLocale`,
  `normalizeLocale`, `preferredLocale`, `DEFAULT_LOCALE` and `LOCALES` are
  TypeScript, one to a file. Their imports carry `.ts` extensions and the JSON
  import attribute: `scripts/seed-worker.cjs` loads main's `appData.js` under
  Electron's own Node with no bundler, and that Node (24.19 in Electron 42)
  strips the types. Checked by importing `createTranslator.ts` under
  `ELECTRON_RUN_AS_NODE`. `make e2e`: 829 passed, 4 skipped.
- **Generic renderer code is in `src/Shared/Ui`**: seven `.js` files left
  `jsRemaining` (787 → 780).

What a reviewer should know:

1. **`SegmentedControl`'s contract changed with its types.** An option is
   `{ id, label }`, no longer `{ value, label }`; the model is `v-model:picked`;
   the dense flag is `is-compact`. Eleven option lists and fifteen tags in
   legacy JavaScript were changed by hand. `data-value` on each button is kept,
   because e2e and the sidebar's keyboard driver select by it.
2. **e2e caught what nothing else could.** The two Mermaid theme controls bind
   with `:value` and `@update:value` instead of `v-model`, so the scripted
   rename missed them, and five `mermaid-theme` specs failed. No unit test
   mounts those components and the legacy side has no compiler. A prop renamed
   on a `Shared` component is only as safe as the e2e that drives each caller.
3. **`isLocale` now narrows to the shipped ids** (`'en' | 'en-XA'`), which
   vue-i18n's typed `locale` needs.
4. **A single nested Prism token is now flattened** where the legacy code
   stringified it and then fell back to plain text. Prism does not produce one
   for the grammars loaded; the existing cases pass unchanged.
5. **A declaration file cannot share a name with a module**: `prism.d.ts` beside
   `prism.ts` is ignored without a word. It is `prismjs.d.ts`.
6. `git rm` refuses a file with unstaged edits, and a chained command then
   skips everything after it; twice a step ran only in part until checked.

#### Slice C, the module's renderer — 2026-12-11

Three commits: the legacy fixes the characterisation found, the frozen suite
(`4777fa59`), the logic (`34256e37`), then the components.

- **Legacy bugs, fixed first with red tests** (`e12608ae`): `toString` as a
  dialect crashed the rendered editor's setup, as a toolbar action it threw from
  `createElement`, and as a key name it scrolled a tool panel by `NaN`. Each was
  a bare index into a lookup table. None is reachable from the UI.
- **Frozen suite:** 113 cases in four files, bound in `rendererSubject.ts`. Alone
  it kills 89.27% of the mutants in the eleven legacy files. After the
  conversion it passes with only the binding changed, and the full suite kills
  93.9% in the new files.
- **Ports and the composition root** (D54 to D59): `Shared/Ports/Persistence`
  and `Shared/Ports/CopyText`; `Contract/HashClient` is the module's own typed
  client. `src/App/Renderer` builds `persistence` over the legacy `persist.js`,
  `useToolsStore` from `createToolsStore(persistence)`, and `copyText`,
  `hashText` and `hashFile` over `window.api`, typed in `bridge.d.ts`.
  `runCommand` is not built there: `useCommands` drags every store into the
  TypeScript project, so `SavedDiffs.vue` passes its own `run` down as the prop.
- **`npm run check`** green; `make e2e` 830 passed, 4 skipped; theme sweep clean.

What a reviewer should know:

1. **`window.api.hashText` and `hashFile` are now the channels themselves**: one
   request object in, a `Result` out. `ToolHash` was their last legacy caller,
   so the two adapters left `legacyTextToolsApi`. The key set of `window.api` is
   unchanged; `e2e/ipc-registrar.spec.mjs` was moved to the new shape.
2. **`ToolEpoch` binds no colour scheme at all.** Every theme sets
   `color-scheme` on the root and the property inherits, so the inline style and
   the read of the settings store were dead weight. D53 expected a read of
   `data-theme`; this needs neither. `e2e/epoch.spec.mjs` holds the native
   picker's computed `color-scheme` under three themes.
3. **Boolean props were renamed with their types**: `compact` to `is-compact`,
   `tickable` to `is-tickable`, `disabled` to `is-disabled` on
   `SnippetFormatControl`, `visible` to `is-visible` on `QuickLookConvert`.
   `JsonTree` takes `tree` and `name` where it took `value` and `k`.
4. **`SegmentedControl` is generic over its option ids**, so a panel's mode is a
   union and not a string. `check-raw-text.mjs` read `generic="TId extends
string"` as UI copy; a `<script>` tag line is now skipped.
5. **`TextToolDialog` picks its panel from a table** and mounts it through
   `<component :is>`; `ToolHash` keeps its own branch because it alone takes the
   hash client.
6. **The renderer layer may import `Shared/Ports`.** The boundary table and
   `.dependency-cruiser.mjs` forbade it, which D54 and D55 contradict.
7. **A template ref the script never reads is "unused" to `vue-tsc`.**
   `HighlightedTextarea` binds its two elements with function refs.
8. **`RenderedEditor` hands its attributes and listeners to `JiraRendered` as
   one bound object.** Strict templates reject a fallthrough attribute the child
   does not declare.
9. Hardcoded English in the panels (`Text`, `File`, `Encode`, `matches …`,
   `N dups`) was carried over as it was. `check:rawtext` does not see a
   one-word capital or a lowercase template; extracting them is `Shared/Ui`'s
   or the close-out's job.

### Iteration 4 — 2026-12-11 (`Clipboard`)

Five commits on `refactor/ts-clipboard`: two legacy fixes, the frozen suite
(`d781d0af`), and the conversion.

- **Legacy bugs, fixed first with red tests.** A snippet language named after an
  inherited key (`toString`) became the file's extension (`c7c4d426`). A binary
  plist string whose trailing length could not be read made `readUIntBE` throw,
  so a crafted or cut-short pasteboard rejected the whole paste (`ffafa91c`).
  Neither is reachable from the UI's own language list; the second is reachable
  from any program that writes the pasteboard.
- **Frozen suite:** 112 cases in four files, bound in `subject.ts`. Alone it
  kills 85.93% of the mutants in the six legacy files. It passes against the
  module with only the binding changed.
- **The module:** `Domain` holds the names (`safeName`, `fileStem`,
  `snippetFile`, `patchFileName`), the caps and the thirty-minute window.
  `Contract` holds four channels. `Application` holds every flavour reader and
  writer, the constant PowerShell command and `FileCopyService`, over three
  ports (`FileStage`, `Pasteboard`, `ProgramRunner`). `Infrastructure` holds
  `StageDirectoryGateway`, `runProgram` and the routes. Mutation score on the
  new code, full suite: 85.6% at first, then 82% to 100% on the seven files
  that were weak, after two dead checks went and unit tests were added.
- **`npm run check`** green (5,968 tests); `make e2e` 830 passed, 4 skipped; the
  clipboard specs also pass natively on macOS (15), where the flavours differ.
  No component moved, so no theme sweep.

What a reviewer should know:

1. **The fences of hard rule 7 are unchanged and each is held by a named case**:
   the staged path reaches PowerShell in the environment and never in argv, a
   failed hand-off fails closed, a request carries bytes and a display name and
   never a path, staged files are pruned at thirty minutes and swept on launch
   and on quit, and a secret snippet is refused.
2. **Main is lent Electron, it does not import it.** `startModules` takes
   Electron's `clipboard` and `app` from the legacy entry and adapts them to the
   module's ports, so no file under `src/Modules/Clipboard` or `src/App/Main`
   imports `electron`. `node:child_process` is imported in one file,
   `Infrastructure/runProgram.ts`.
3. **`startModules` now returns what a module offers legacy main.** `mail.js`
   stages the public key and copies a sealed file through functions lent at
   launch (`lendClipboard`), where it used to import two legacy files. `Mail`
   takes them as ports in Iteration 5.
4. **`diffPatchFile` did not move.** `module-map.md` put `utils/copyAsFile.js` in
   this module's Domain, but half of it reads the comparison store and builds a
   unified diff: that half is `Comparison`'s (D46) and stays legacy, calling
   `patchFileName` from this module. Its guards still answer in English
   sentences; that goes with `Comparison`.
5. **A snippet refusal is a code and a catalogue key** (`copyAsFile.nothing`,
   `.secret`, `.empty`), where it was an English sentence in `utils/`.
6. **Legacy `window.api` shapes are kept by `legacyClipboardApi`** for
   `copyText`, `readText`, `copyAsFile` and `canCopyAsFile`: 26 legacy files
   call `copyText`. A request main refuses for its shape is thrown by the
   channel and answered as `{ ok: false }` or `{ error: 'bad-request' }` by the
   adapter, as before.
7. **Three checks that could never be false were removed**, found as equivalent
   mutants: the absolute-path test after a file URL is parsed, the blank and
   comment filter ahead of it, and the route's size check ahead of the stage's
   own.
8. **`tests/App/Main/idleLegacyMain.ts`** is a legacy main that lends everything
   and does nothing, with no temp directory, so a module's test fakes only what
   that module is lent and no launch sweep can reach a real directory.
9. **Under jsdom, Node's `Buffer` is not `instanceof Uint8Array`.** The binding
   checks both. Production has one realm, so the contract's
   `z.instanceof(Uint8Array)` is not affected; `e2e/copy-as-file.spec.mjs`
   holds that.
10. The Windows write path cannot run in CI's e2e (Linux) or here; it is held by
    the unit cases and by the packaged smoke on Windows.

### Iteration 5 — 2026-12-11 (`Mail`), main process

Two commits on `refactor/ts-mail`: the frozen suite (`cf0df2fd`) and the
conversion. The renderer slice (`features/email`) is not started.

- **Frozen suite:** 85 cases in two files, bound in `subject.ts`. Alone it kills
  93.16% of the mutants in `mail.js`, `mailto.js` and `mailAddress.js`. It
  passes against the module with only the binding changed, and the binding now
  goes through the real preload adapter, so the legacy `window.api` shapes are
  held by it too.
- **The module:** `Domain` holds address validation, header and body text, the
  subject template and the key message. `Application` holds `buildMailto` and
  `MailHandoffService` over one ports interface. `Contract` holds two channels
  that answer one `Result`. Mutation score on the new code, full suite: 95.36%.
- **`npm run check`** green (6,030 tests); `make e2e` 830 passed, 4 skipped; the
  email specs pass natively on macOS.

What a reviewer should know:

1. **The fences of hard rules 1 and 7 are unchanged and each is held by a named
   case**: nothing in the module's import graph opens a socket; the `mailto:`
   is built in main from the trust store's addresses; the link policy is asked
   about the very URL that is opened; the user confirms in a box on the
   sender's window before the OS is handed anything; a refusal past the write
   names the written file.
2. **`shell.openExternal` still has three call sites.** `src/main/mail.js` is
   now 26 lines that lend the Mail module what is still legacy: Sharing's trust
   store, sealer and identity key, the App shell's link policy, and Electron's
   dialog and shell, each called at call time because e2e replaces them on
   Electron's own objects. The file goes when `Sharing` and the shell convert.
3. **A route now sees its caller.** `Shared/Ipc` passes Electron's event to the
   route as a second, opaque argument, so the confirm box stays attached to the
   window the request came from. The checksum picker of Iteration 3 is still
   unparented, as it was written; it can take the same argument.
4. **A request of the wrong shape is refused before anything runs.** The legacy
   handlers passed whatever arrived to the trust store and the sealer.
   `legacyMailApi` keeps one leniency the legacy renderer relied on: a key
   label that is not text is no label.
5. **The channel's preference is `shouldReveal`**; the legacy renderer still
   says `reveal` and the adapter renames it.
6. **`isValidEmail` and `normalizeEmail` take `unknown`.** They are boundary
   validators over stored, untrusted values, and the legacy trust store calls
   them with whatever a file held.
7. **The key message is still English text in code** (`My Diff Bro key`). It is
   the body of an email to another person, not UI; whether it follows the UI
   locale is a product question nobody has asked.
8. **`MailHandoffService` may not import `node:path`** (the Application layer's
   boundary), so the file name of a path is a Domain helper, `fileNameOf`.
9. **Invisible characters in a test source must be escapes.** A bundle written
   through a tool call turned some `\uXXXX` sequences into the characters
   themselves; the suite was scanned and they were put back.

#### Groundwork for the renderer slice: the dialog shell in `Shared/Ui` (D60)

`EmailHandoffDialog` renders the dialog shell and `EmailSettings` the setting
toggle, and a module component may import nothing legacy. The maintainer chose
to move both to `Shared/Ui` now.

- `DialogShell.vue` (was `BaseDialog`), `SettingToggle.vue`, `useDialogResize`,
  `resizeCentered`, `RESIZE_GRIPS`, `trapTab` and `OPEN_DIALOG_COUNT` are
  TypeScript in `src/Shared/Ui`, with their tests under `tests/Shared/Ui`.
- `npm run check` green (6,034 tests); `make e2e` 830 passed, 4 skipped; theme
  sweep clean.

What a reviewer should know:

1. **The shell is `DialogShell`.** The naming rules ban `base` in a name under
   the new layout, so 38 files changed a tag and an import. `docs/standards.md`
   and the three skills say `DialogShell` now.
2. **Its boolean props took their prefixes**: `is-closable`, `is-resizable`,
   `should-close-on-escape`, `should-close-on-backdrop`; on `SettingToggle`,
   `is-checked` and `is-disabled`. Each was rewritten only inside its own
   component's opening tag, and a scan afterwards found no old attribute left.
3. **"Maximized" is a prop, not a store read.** Only `TextToolDialog` and
   `EncryptDecryptDialog` are resizable, so each passes
   `:is-maximized="settings.maximizeDialogs"`.
4. **The UI store no longer counts dialogs.** The shell counts itself in and out
   of `OPEN_DIALOG_COUNT`, and `hasOpenDialog` reads it. `noteDialog` and
   `openDialogs` are gone; three legacy tests set the count directly and reset
   it before each case, because it outlives a Pinia instance.
5. **The focus trap is its own unit, `trapTab`**, with the tests the inline
   version never had. One thing they recorded and did not change: an `input`
   with `tabindex="-1"` still counts as a stop.
6. **The drag zones are grips.** `handle` is a banned word too.
7. `useDialogResize` reports the size it started at for a press that never
   moved; the legacy version reported nulls.

#### The renderer slice — 2026-12-11

Three commits: a legacy fix (`c59928dc`), the frozen store suite (`ecd19aaa`)
and the conversion.

- **Legacy bug, fixed first with a red test:** a refusal code named after an
  inherited key (`toString`) handed a function to the translator and the notice
  drew it. Main never answers with such a code.
- **Frozen suite:** 35 cases, bound in `rendererSubject.ts`. Alone it kills
  91.84% of the mutants in the legacy store. It passes against the factory with
  only the binding changed.
- **The slice:** `createEmailStore(ports)` with `persistence`, `showNotice` and
  the module's own `mailHandoff` client; `handoffNotice`; `EmailHandoffDialog`
  and `EmailSettings`, each taking the store as a prop (D58).
  `src/App/Renderer/useEmailStore.ts` builds it once.

What a reviewer should know:

1. **The renderer composition root can import legacy stores.**
   `tsconfig.renderer.json` now includes the legacy JavaScript unchecked, so
   `src/App/Renderer/showNotice.ts` imports the comparison store, as D59
   meant. `runCommand` of Iteration 3 can be built there too.
2. **`window.api.mailHandoff` is the channel itself now.** The store was its
   last legacy caller. `legacyMailApi` keeps only `emailKey`, which Sharing
   still calls.
3. **Six notices left the source for the catalogue**, word for word, so the
   frozen suite holds them: `emailNotices.noAddressFor`, `.noAddressAddOne`,
   `.savedAs`, `.openAndCopied`, `.openAttach`, `.openNoLocalCopy`.
4. **The store's booleans took their prefixes** (`shouldRevealAfterCreate`,
   `isSending`), and `compose` answers `'opened'` or `'refused'`. On disk the
   preference keeps the key it was first written under, `revealAfterCreate`.
5. **The decrypted entry is held in the factory's closure**, no longer at
   module scope, so two stores can never share a pending draft.
6. **From here on, e2e and the theme sweep run once per iteration, at its
   end** (the maintainer, 2026-12-11); unit tests and mutation checks cover
   the changes in between.

### Iteration 6 — 2026-12-11 (`Backup`)

Four commits on `refactor/ts-backup`: the frozen main suite (`67b6f25b`), the
main-process conversion (`bded3fac`), the frozen store suite (`a8665375`), and
the renderer conversion.

- **Frozen suites:** 41 cases for main (92.38% of mutants killed alone;
  `configBackup.js` 98.44%) and 15 for the store, at the level the app
  composes it (87.23%). Both pass with only their bindings changed.
- **Golden file:** a configuration archive written by the current release is
  committed in `tests/Characterisation/Backup/goldenArchive.ts` and must open
  for as long as the format is `diffbro-config/1`.
- **The module:** `Domain` holds names, the window, the payload and the offered
  prune ages; `Application` holds `RollingBackupService` and
  `ConfigArchiveService`; `Infrastructure` holds the folder and store-file
  gateways, the cipher, the destination check and the zip; `Contract` holds
  three channels; `Renderer` holds `createConfigBackupStore` and its dialog.
  Mutation score on the new code: 95.38% for main, 88.48% for the store and
  its composition.
- **`npm run check`** green (6,080 tests); `make e2e` and the theme sweep ran
  once, at the end.

What a reviewer should know:

1. **The crypto is unchanged, and held three ways**: the negative cases
   (tampered ciphertext, tag, nonce and salt; truncated ciphertext; wrong
   passphrase; out-of-bounds key-derivation cost, refused before any key is
   derived), the golden archive, and a round trip.
2. **`KeyDeriver` is in `Shared/Ports`** now that a second module needs it.
3. **Sharing still owns the `config:*` handlers.** The identity and the trusted
   keys go into the envelope in main, so `share.js` is lent sealing, opening
   and the zip at launch (`lendBackup`), and a store save still offers a
   rolling backup through `setBackupHook`. `share.js` sits at its exact size
   ratchet, so its own destination check went: the zip refuses the same paths.
4. **A restore that cannot write answers `write-failed`**, where the legacy
   handler answered the file system's own message.
5. **`settingsBackup.js` did not move.** `module-map.md` placed it here, but it
   is a mixin on the settings store and reads its state; it is `Settings`'.
   `BackupSettings.vue` is a legacy settings pane too, and reaches the three
   channels through `legacyBackupApi`.
6. **The legacy prune adapter refuses an age the app does not offer.** A first
   draft sent 7 for anything that was not 14; an age must never be swapped for
   another, so the adapter answers `bad-request` without asking main, and a
   test holds it.
7. **Six notices and the passphrase hint left the source for the catalogue**
   (`configBackupNotices.*`, `passphrase.tooShort`), word for word.
   `MIN_PASSPHRASE_LENGTH` and `isPassphraseTooShort` are in `Shared/Kernel`;
   the legacy `passphrase.js` reads the length from there.
8. **The dialog's form logic is a store action, `submit`**, with unit tests it
   never had: a backup passphrase under eight characters keeps the dialog open
   and asks nothing of main; a restore takes any length.
9. **Two file names that differ only in case are one file on macOS.**
   `BackupPayload.ts` and `backupPayload.ts` overwrote each other before
   `check:case` could see them. The type is `BackupContents`.

### Iteration 7 — 2026-12-11 (`Cli`)

Four commits on `refactor/ts-cli`: a legacy fix (`690f780e`), the frozen suite
(`73a83e8a`), a second legacy fix (`eec428dc`), and the conversion.

- **Frozen suite:** 159 cases through three subject files: the argv parser and
  help, name completion, the create-snippet conversation over a scripted
  reader and over a real readline, the draft file and the shim on disk, and
  the name-completion composable. Alone it kills 91.11% of the mutants in the
  pure files and 88.77% in the reader, prompt, draft, shim and composable. It
  passes on the new code with only its bindings changed.
- **The module:** `Domain` holds the parser (one file per verb), help, name
  completion, the conversation's pure parts, terminal text, the shim script
  and `shQuote`; `Application` holds `SnippetPromptService` and its `Reader`
  port; `Infrastructure` holds the readline reader, the four draft-file
  functions, `ShimGateway` and three routes; `Contract` holds three channels;
  `Renderer` holds `CliSettings.vue` and `useNameComplete`. Mutation score on
  the new code: 90.59%.
- **`npm run check`** green (6,049 tests, 703 JavaScript files left);
  `make e2e` 830 passed, 4 skipped; the theme sweep ran once, at the end.

What a reviewer should know:

1. **Two legacy bugs, both a lookup that reached `Object.prototype`.**
   `diffbro toString` (and `constructor`, `valueOf`, `__proto__`) ran a
   built-in as the verb, and its answer was taken for a parsed launch: the app
   started as if nothing had been asked. A colour named `toString` painted a
   function's source into the escape sequence. Each was fixed in the legacy
   code first, with a case that was seen to fail. The new parser keeps its
   verbs and colours in a `Map`.
2. **A mutant deleted Stryker's sandbox.** With the "is this path ours" guard
   mutated open, the suite's hostile draft paths were removed for real: `''`
   resolves to the working directory. Hostile paths now sit under the test's
   own root. Any later suite that hands a deleting function a path it must
   refuse has to do the same.
3. **`cliRoute.js` is still legacy, and now starts the module.** Its routing
   leans on git, the merge route, Quick Look and the file fence, none of which
   has converted. It builds `cli` at import, because help and a malformed
   command answer in the terminal before the app is ready, and lends its
   channels to `startModules` (`LegacyMain.cli`). The `git:*` handlers stay
   there until `Merge`.
4. **The shim channels keep their wire names and answer with a `Result`.** A
   refusal is a code (`foreign-file`, `write-failed`) and the pane words it;
   "A different diffbro exists there." moved to the catalogue word for word
   (`cliSettings.differentExists`). A failed write no longer shows the file
   system's own message. The confirm before an install is asked in main and
   held by a route test: declined, nothing is written.
5. **Three things come in as ports**, because their owners are still legacy:
   the catalogue, git's `revision:path` grammar and the editor's syntax list.
6. **The command the renderer receives is unchanged**, `transient` included.
   Inside main, help answers `isKnown` where it answered `ok`.
7. **`shQuote` is imported from `Cli/Domain` by `gitTool.js` and
   `gitMergeTool.js`.** It moves to wherever the git wrapper lands.
8. **The draft file is four functions, not a gateway**: none of them holds
   state, and the temp directory is asked for at each call, which the e2e
   profiles depend on.
9. **Two tolerances changed.** A stored name that is neither text nor a number
   is no name (it used to be completed against as `[object Object]`), and an
   argv that is not an array is no words (it used to throw).
10. **`useNameComplete` takes `isReadOnly`**, and collapses the caret to the
    model's length, which is the field's own.
11. **The Windows install case runs only on Windows.** On a POSIX host a
    Windows target is one file with backslashes in its name, written into the
    working directory; the first draft of the suite left one in the repo.

### Iteration 8 — 2026-12-11 (`Runner`)

Four commits on `refactor/ts-runner`: the frozen main suite (`5fcdb051`), a
legacy fix in the renderer (`f7ef3997`), the frozen renderer suite
(`f06a7ba8`), and the conversion of both halves together.

- **Frozen suites:** 185 cases for main through two subject files (93.72% of
  mutants killed alone) and 91 for the renderer through one (88.10%, no file
  under 81%). Main is held at two levels: the rules, and the ten channels with
  Electron mocked and stand-in interpreters on disk. All 276 pass on the new
  code with only the three subject files changed.
- **The module:** `Domain` holds the curl splitter, the fixed argv per
  language, the runners file's shape, version and trap rules, and the
  renderer's line scanner and pane text; `Application` holds `RunService`,
  `RunRegistryService`, `ProgramChoiceService` and five ports; `Infrastructure`
  holds `ProgramRunnerGateway` with `ChildRunAdapter`, the settings file, the
  program finder, the dialogs and the routes; `Contract` holds ten channels;
  `Renderer` holds the store, three composables and six components. Mutation
  score on the new code: 89.18%.
- **`npm run check`** green (674 JavaScript files left); `make e2e` and the
  theme sweep ran once, at the end.

What a reviewer should know:

1. **A program that never started could have taken the app with it.** The
   first draft of the kill path turned a missing pid into group id zero, which
   is the caller's own process group. The legacy code threw there and fell
   back to killing the child alone. Stryker found it by dying twice at the
   same mutant. A test was seen to fail, and only a real pid is now ever
   turned into a group id (`killTree.ts`).
2. **Two more inherited-key lookups, in the legacy renderer.** Asking which
   lines of a `constructor` snippet can run threw, and an exit reason of
   `constructor` put a function into the pane's details. Fixed in the legacy
   code first; the new tables are a `Map` or an own-key record.
3. **`spawn` and `execFile` are called in one file, `nodeChildProcesses.ts`,
   behind `ProgramRunnerGateway`.** The plan called the port `ProcessRunner`;
   the naming rule refuses the word, so it is `ProgramRunner`.
4. **A request of the wrong shape is refused by the channel's schema**, as a
   rejection, where the legacy handler answered `bad-request`: a language the
   app cannot run, minutes that are not whole, a typed path that is empty, too
   long or holds a NUL, code past eight mebibytes. The store reads a
   rejection as a refusal, and the frozen suite reads both as `bad-request`.
5. **The wire names are unchanged; the bridge methods are the channels.**
   `runStatus`, `runEnable` and the rest became `runnerStatus`,
   `enableLanguage`, `browseProgram`, `chooseProgram`, `useProgramPath`,
   `findPrograms`, `disableLanguage`, `setStopAfter`, `startRun` and
   `stopRun`, each taking one object and answering a `Result`. Four e2e specs
   that called the bridge directly moved with them.
6. **`runners.json` is written under the names it always had** (`enabled`,
   `confirmed`), though the code says `isEnabled` and `isConfirmed`. A frozen
   case compares the file byte for byte.
7. **`run:output` and `run:exit` are still plain events.** The channel kernel
   has no push from main, so a run reports through an `Audience` port made
   from the request's sender.
8. **`src/main/runner.js` is a twenty-line lender**: Electron's dialogs over
   the asking window, the runners file's path, and whether a snippet id is
   secret. The dialog texts and the rules are the module's.
9. **`RUNNABLE_LANGUAGES` and `STOP_AFTER_MINUTES` are the module's.**
   `shared-legacy/snippetLanguages.js` lost them and `labelKeyOf`, which
   nothing else used.
10. **Monaco stays out of the module.** The gutter needs the editor's line
    height, which only Monaco's own enum can ask for; the composition root
    passes it in (`App/Renderer/useTabRun.ts`), along with the copy port and
    what keeps a run's output as a snippet.
11. **The store's readers are actions**, not getters: `errorFor`,
    `noticeFor`, `isEnabled`, `runFor`, `outputText`. They read the same
    reactive state.
12. **The `LanguageRow` DOM test came across as a unit test** against the new
    component, with the same selectors and texts.
13. **The channel suite's stand-in interpreters are shell scripts**, so those
    cases run on POSIX only.

### Iteration 9 — 2026-12-12 (`Claude`)

Four commits on `refactor/ts-claude`: a legacy fix in the MCP protocol
(`9f3a85f9`), the frozen main suite (`85905f7d`), the frozen renderer suite
(`d212841f`), and the conversion of both halves together.

- **Frozen suites:** 206 cases for main through three subject files (83.61%
  of mutants killed alone, before the tool list was pinned word for word) and
  39 for the renderer through one (86.36%). Main is held at three levels: a
  session over a profile on disk, the pieces that connect a Claude app, and
  the nine channels with Electron mocked. All 244 that run here pass on the
  new code with only the four subject files changed.
- **The module:** `Domain` holds the scopes and the grant's shape, the input
  reader and its limits, what of the library is visible, the tool
  definitions, the setup line and the config merge; `Application` holds
  `McpSessionService`, `ToolService`, `ResourceService`, `LibraryService`,
  `ConnectionService`, `AppConnectService` and six ports; `Infrastructure`
  holds the grant's HMAC, `ClaudeFilesGateway`, `ClaudeAppsGateway`, the macOS
  hand-over, the inbox watch and the routes; `Contract` holds nine channels;
  `Renderer` holds the store and eight components. Mutation score on the new
  code: 88.42%.
- **`npm run check`** green (651 JavaScript files left); `make e2e` and the
  theme sweep ran once, at the end.

What a reviewer should know:

1. **A test wrote the developer's real Claude Desktop config.** The first
   draft of the channel suite faked the home folder with `vi.mock('os')`,
   which never reached the legacy file's own `import { homedir } from 'os'`.
   Four cases ran the legacy `connectDesktop` against
   `~/Library/Application Support/Claude/claude_desktop_config.json`: they
   added a `diffbro` entry and overwrote `.diffbro-backup`. No program was
   started. Exactly that entry and that backup were removed by hand; the file
   before it could not be recovered byte for byte. The suite now names its
   temporary home outright, checks it through a by-name import before every
   call, and only records what it would run. The new code takes the home
   folder as a port (`Machine`), so no test of it can reach the real one.
2. **An MCP method named after an inherited key was found.** `constructor`,
   `toString`, `__proto__` and `hasOwnProperty` were looked up on a plain
   object and called. Fixed in the legacy code first; the new table is a
   `Map`.
3. **A request of the wrong shape is refused by the channel's schema**, as a
   rejection, where the legacy handlers answered `bad-request`, `null` or
   `false`: a grant that is not one, a target that is not `code` or
   `desktop`, a proposal id that is not text. The frozen suite reads both the
   same way.
4. **The wire names are unchanged; each bridge method takes one object and
   answers a `Result`.** Activity entries reach the window as
   `{ when, tool, touched }`, a connection as `isEnabled` and `hasKeyError`,
   an app as `isAvailable`. The two files on disk keep the names they always
   had (`enabled`, `at`, `mac`; `at`, `tool`, `item`).
5. **`inboxStore.js` stays legacy until `Vault`.** It seals under the vault
   key with the vault's own cipher, so the module reaches it through an
   `Inbox` port, and its answers are parsed on the way in
   (`App/Main/inboxOf.ts`). The library, the differ, the tag rules and the
   language list arrive the same way (`App/Main/claudeServerOf.ts`).
6. **`src/main/claude.js` is a thirty-line lender and `src/main/mcp.js` keeps
   only the stdio loop.** The kill switch, the key retry and the Windows
   stdin handle are Electron's and stay there.
7. **The byte caps are counted without `Buffer`.** `Domain` and `Application`
   have no platform, so `utf8Length.ts` counts UTF-8 bytes itself; a test
   holds it to `Buffer.byteLength`, lone surrogates included.
8. **The store's readers are actions**, as in `Runner`: `isEnabled`,
   `scopes`, `pendingProposals`, `snippetProposals`, `diffProposals`. The
   library and the tabs are a `Desk` port, so the store imports no legacy
   store; `App/Renderer/claudeDesk.ts` binds it.
9. **Four thin components in `App/Renderer` bind the module's views to the
   legacy stores** (`claudeViews.ts`), so `App.vue`, the two panels and
   Settings changed one import each. `ProposalBar` no longer reads the tab or
   opens the save dialog itself: it is given a `Review` and emits `accept`
   and `close`.
10. **`SidebarNav.vue` and `useSidebarNavKeys.js` stay legacy.** They are the
    sidebar's, not the connection's, and move with the `App` shell. The
    frozen case for the keys still binds to the legacy composable.
11. **The three settings panes carry their own heading rule**
    (`SettingsHeading.css`) in place of a scoped import of the legacy
    `SettingsDialog.css`.
12. **`isClaudeLink` and `firstClaudeUrl` are the module's**; `claudeLink.js`
    is gone.

### Iteration 10 — 2026-12-12 (`LAN`)

Three slices, each on its own stacked branch, each a frozen suite and then a
conversion: the transport (`refactor/ts-lan-transport`), pairing, sending,
revocation and the channels (`refactor/ts-lan-main`), and the renderer
(`refactor/ts-lan-renderer`). One legacy fix sits before the renderer suite
(`b6b9755a`).

- **Frozen suites:** 281 cases for the transport through four subject files
  (89.48% of mutants killed alone), 300 for main through three (84.90%), and
  74 for the renderer through one (83.76%). All 655 pass on the new code with
  only the subject files changed.
- **The module:** `Domain` holds the frame limits, the peer table, the rate
  limit and admission, the settings, the code alphabet, entries and offers;
  `Application` holds `FrameRouterService`, `LanSessionService`, the three
  pairing services, `OfferService`, `OfferReceiverService`, `RevokeService`,
  `TrustedSendersService` and `SharingService`; `Infrastructure` holds every
  socket, mDNS, the frame reader, the signed acknowledgement and notice, the
  three files on disk and the routes; `Contract` holds thirteen channels and
  `LanClient`; `Renderer` holds the store and fourteen components. Mutation
  score on the new code: 91.43% for the transport, 89.61% for main, 87.19%
  for the renderer.
- **`npm run check`** green: 6,734 tests, coverage 96.40 / 91.39 / 96.29 /
  96.99, 593 JavaScript files left. `make e2e` (830 passed, 4 skipped) and the
  theme sweep ran once, at the end of the third slice.

What a reviewer should know:

1. **The socket fence moved with the code.** `net` and `dgram` are allowed
   only under `src/Modules/LAN/Infrastructure/**` and banned in `src/main`,
   `src/preload`, every other module, `src/App/Main`, `src/App/Preload` and
   `src/Shared`. It was proven with planted imports. `http`, `https`, `http2`
   and `tls` stay banned everywhere.
2. **The first e2e run of the iteration failed 80 of 830, and the cause is
   only half understood.** An `evaluate` Playwright sends to the main process
   in a window of about 15 ms just before the first window opens lost its
   answer ("Resulting promise was garbage collected"); a second one always
   succeeded, and none sent after the window opened was lost in 6,000 calls
   per launch. The Iteration 9 and transport builds lose nothing in 192
   launches; the build with the main slice loses about one launch in twenty,
   and still does with sharing never started. A build with no LAN code loaded
   in main loses nothing. No statement was isolated: it follows the code being
   in the bundle, not anything it runs. `launchApp` now hands a launch over
   once its first window exists; 600 launches with continuous evaluates lost
   nothing after that. Every `launchApp` launch has a main window;
   `hidden-launch.spec.mjs` has its own launcher and is untouched. Because
   e2e ran once per iteration, the first two slices were committed before
   this was seen.
3. **Three differences the frozen main suite caught.** A loose zod object
   re-ordered the identity's fields and so changed the bytes of the pairing
   key text: Sharing's object is now passed through untouched. A revocation
   read the trust store after the identity, not as the notice arrived. Trust
   changes were batched with network changes; they are announced at once
   again (`onTrustChanged`), and only network changes settle for 100 ms.
4. **`lanIpc.js` scored 70.59% alone** in the frozen main suite; the suite as
   a whole is over the bar. It is now a forty-line lender (`lanLent`) and the
   only legacy LAN file in main.
5. **A pairing stage named after an inherited key returned a function.**
   `pairingResult` looked `toString` up on a plain object. Fixed in the legacy
   code first, with a test seen failing; the new table is a `Map`.
6. **The wire names are unchanged; each bridge method takes one object and
   answers a `Result`.** The window now calls `sharingState`, `updateSharing`,
   `silenceSharing`, `addPeer`, `submitPairingCode`, `cancelPairing`,
   `confirmPairing`, `pastePairingCode`, `waitingOffers`, `openOffer`,
   `declineOffer` and `stopSharingWith`, and reads `isEnabled`, `isVisible`,
   `hasPopups`, `isOnline` and `isTrusted`. `lan.json` keeps `enabled`,
   `visible` and `popups`. `App/Preload/lanApi.ts` holds the bridge so the
   legacy preload stays under its size cap.
7. **`lanSend` is the one legacy bridge name left** (`legacyLanApi.ts`). The
   legacy Sharing renderer calls it and reads its answer in the old shape; it
   goes with `Sharing`.
8. **A peer's version is optional in the state a window is told.** The legacy
   store took any state; the frozen suite holds a peer with no version to
   "speaks the first", so the schema allows it.
9. **The store's readers are actions**, as in `Runner` and `Claude`:
   `isActive`, `reachable`, `nearby`, `isSilenced`, `isBellShown`,
   `currentOffer`, `liveRequests`, `silencedUntilText`. Notices and tabs are
   a `LanDesk` port bound in `App/Renderer/lanDesk.ts`, so the store imports
   no legacy store.
10. **Four thin components in `App/Renderer` bind the module's views to the
    legacy stores** (`lanViews.ts`). `ReceivedBar` is given the tab and emits
    `save` and `close`. The legacy Sharing slice reaches `isUpdateNeeded` and
    the store through `App/Renderer`, never the module itself.
11. **`useCountdown`, `useCopiedFlag` and `utils/countdown` were LAN-only and
    are gone**; the copied flash is `Shared/Ui/useCopyFeedback`.
    `shared-legacy/{lanProtocol,pairingCodeText}.js` are gone too.

### Iteration 11 — 2026-12-12 (`Vault`)

Two slices on `refactor/ts-vault`, each a frozen suite and then a conversion,
with two fixes between: the golden files restored (`8f8739b2`) and a legacy
fix before the renderer suite (`72b45c20`).

- **Frozen suites:** 254 cases for main through five subject files, negative
  cases first (91.14% of mutants killed alone), and 118 for the window's
  store through one (90.74%). All 372 pass on the new code with only the
  subject files changed.
- **Golden files** (D32) sit in `tests/data/golden/vault`: a plain key file,
  a saved diff and a snippet sealed under it, an inbox proposal, and two
  derived keys. They were written by the legacy code and open on the new.
  `standards.md` is amended for the folder.
- **The module:** `Domain` holds the box, the store names and the files that
  travel, the move plan, the bindings an entry's box is sealed to, the scrypt
  cost rules, proposals, and what a saved diff is read as; `Application`
  holds `VaultKeyService`, `CipherService`, `StoreService` and
  `StorageFolderService`; `Infrastructure` holds the AES-GCM cipher, the
  scrypt deriver, the key file, the storage folder, the store files and the
  proposal inbox; `Contract` holds ten channels; `Renderer` holds the store
  and the delete dialog. Mutation score on the new code: 90.81% for main,
  90.92% for the renderer.
- **`npm run check`** green: 7,105 tests, 578 JavaScript files left.
  `make e2e` (830 passed, 4 skipped) and the theme sweep ran once, at the end.

What a reviewer should know:

1. **Two golden files were reformatted by mistake, and restored.** A blanket
   `prettier --write tests` rewrote the whitespace of two of them and the
   change went into the conversion commit. They are back byte for byte as the
   frozen commit has them, and `tests/data/golden` is in `.prettierignore`.
2. **The channel kernel has a sync route.** `store:load` is the one channel a
   window waits on, so its stores can read during setup. `syncRoute` and
   `registerSyncChannels` answer `null` for a request the schema refuses and
   for a fault, which is reported: a window is never left waiting.
3. **Both processes start the module in `src/main/vault.js`.** The app and
   `diffbro mcp` read the same key and folder, so the module arrives in the
   composition root already running, as the terminal command does.
   `vault.js` and `appData.js` are lenders: Electron's profile folder,
   keychain, dialogs and shell, and the five names the legacy main calls.
4. **The key is `KeyMaterial` and leaves through no channel.** A key that
   cannot be had is a `VaultKeyUnavailableError`, which the kernel answers as
   the channel's error, apart from `null` for an entry that does not open.
5. **The wire names are unchanged; each bridge method takes one object and
   answers a `Result`.** `legacyVaultApi.ts` keeps the old names and shapes
   (`vaultEncrypt`, `vaultDecrypt`, `storeLoad`, `storeSave`, `dataDir*`,
   `storeReveal`, `relaunch`) for the legacy stores and settings: a request
   main refuses for its shape is still an answer there, never a rejection.
6. **The seed worker loads three of the module's files with no bundler**
   (`recordedFolder.ts`, `sealText.ts`, `openText.ts`). They hold no runtime
   import of another file; checked under Electron's own Node, and guarded by
   `seedWorker.test.js`, which now passes over type-only imports.
7. **Two legacy bugs were found and fixed in the legacy code first.** A
   compared file called `a.constructor` got the Object function as its
   format. And one entry that was not an object made the whole vault file
   read as empty, which the next save would have written back.
8. **A saved diff without an id, both times and a box is passed over.** The
   legacy store kept such an entry though it could never open. Fields a newer
   version might add beside an entry are no longer carried through a rewrite.
9. **The four known import cycles are gone, and the list is empty.** The
   three core stores reach the vault store through `vaultStoreRef.ts`, which
   the store's binding fills in as it loads; the binding imports them for its
   desk. dependency-cruiser confirmed each cycle's disappearance.
10. **The store's readers are actions, and three names changed:** `active`
    is `activeDiffs()`, `importedActive` is `receivedDiffs()`, `addShared` is
    `receive()`. The four group readers keep their names and are called.
    `saveShareTwin` answers the twin's id or null.
11. **The first e2e run failed 69 of 830 on one missed call site.**
    `SavedDiffsSection.vue` read a group as a property through a computed
    name, which no search for the group names found. It now looks a row up by
    id, since a group is a fresh list on each call.
12. **Sharing's helpers are a port.** The sealable shape, the keep ceiling
    and the three file channels stay legacy (`App/Renderer/vaultSharing.ts`)
    and go with `Sharing`. Row ordering is shared TypeScript in `Shared/Ui`;
    `rowOrder.js` keeps the names the snippet store calls.
13. **`passphrase.js` is gone.** Its two dialogs use the kernel's
    `isPassphraseTooShort` and the catalogue's `passphrase.tooShort`, which
    reads the same as the hardcoded sentence did.
14. **Legacy tests script the bridge under its old names.** A test-only
    setup file (`tests/legacyVaultBridge.ts`) answers `sealText` and
    `openText` through a test's `vaultEncrypt` and `vaultDecrypt` mocks. It
    goes when the last legacy store that seals is converted.
15. **`useDiffRows.js` stays legacy.** It joins the vault's groups to the tag
    filter, which is the snippets'.

### Iteration 12 — 2026-12-12 (`Sharing`)

Three slices on `refactor/ts-sharing`, each a frozen suite and then a
conversion: the sealing core (`948ce229`, `adf28871`), identity, the trust
store and the share channels (`2d5a4165`, `5a9740a0`), and the window's side
(`f765d0fe`, `d0d80911`). Two legacy fixes sit before the last conversion, each
red first: `2811a18a` and `52f94b0c`.

- **Frozen suites:** 626 cases through six subject files. Negative cases come
  first, one per invariant of hard rule 5. Alone against the legacy code they
  kill 94.07% of mutants in the sealing core, 85.33% in the glue and 95.18% in
  the window's side. All 626 pass on the new code with only the subject files
  changed.
- **Golden files** (D32) sit in `tests/data/golden/sharing`: two identities, a
  key file, a key file with a rotation record, a sealed diff and a sealed
  snippet file, written by the legacy code. They open on the new.
- **Both directions against the current release.** Files sealed by v0.22.0's
  code open on the new code and files sealed by the new code open on
  v0.22.0's: ten cases, on the host and in Docker. The check was run on the
  sealing core, which is the only slice that writes or reads a wire format.
- **The module:** `Domain` holds the formats, the lifetime ceiling, key names,
  the sealable shape of a diff, refusal wording and the fingerprint picture;
  `Application` holds `IdentityStoreService`, `RotationService`,
  `TrustStoreService`, `AddressService`, `KeyOfferService`,
  `KeyHandoutService`, `DiffShareService` and `ArchiveService` over eleven
  ports;
  `Infrastructure` holds the sealing crypto, the key envelope, three file
  gateways and the routes; `Contract` holds 21 channels under their old wire
  names; `Renderer` holds the store, three composables and fifteen views.
  Mutation score on the new code: 93.48% for the sealing core, 92.04% for the
  glue, 93.15% for the window's side.
- **`npm run check`** green: 7,652 tests, 540 JavaScript files left.
  `make e2e` (831 passed, 4 skipped) and the theme sweep (6,040 measurements,
  clean) ran once, at the end.

What a reviewer should know:

1. **`src/main/share.js` is a lender now.** It was 504 lines at its size
   ratchet; it is 70, and its entry in `legacySize.mjs` is gone. It starts the
   module with Electron's keychain, dialogs and clipboard, the read gate,
   Mail's address rules and Backup's archive, and re-exports the module under
   the names `lanIpc.js`, `mail.js` and `snippets.js` still call.
   `shareExport.js`, `trustedKeys.js`, `keyExchange.js` and
   `identityEvents.js` are deleted.
2. **Every channel answers a `Result`, and a closed dialog is a refusal.** The
   legacy handlers answered `{ canceled: true }`; a channel answers
   `err('cancelled')`. An unloadable identity and a refused key name are
   domain errors, so the kernel turns them into refusals where the legacy
   code needed `guardIdentity` around each handler. The guard stays exported
   for `mail.js` and `snippets.js`.
3. **The preload has no Sharing adapter.** `legacySharingApi` existed for one
   commit and went with the renderer; `legacyLanApi` went with it. The Backup
   binding, the vault's sharing port, the snippet store's trusted-key lookup
   and five e2e specs read `Result`s now. `legacyMailApi` stays: Sharing's
   binding reads the key hand-off in its old shape, and Mail's frozen suite
   is bound through it. It goes with the App shell.
4. **The Vault and Backup subjects moved.** Both scripted Sharing's answers in
   the legacy shapes. They still do; the subject translates them to channel
   answers. The Vault suite pins a refusal with no reason (`{ ok: false }`),
   which a channel cannot say, so its subject carries it as a code of its own
   and translates it back.
5. **Two legacy defects were fixed first, in the legacy code.**
   `errorMessage` looked a refusal code up by plain indexing, so `toString`
   found `Object.prototype`'s and handed a function to the translator
   (`2811a18a`). The Create file button took its CSS classes from the
   catalogue, so any locale but English gave it a translated class name and
   it lost its button styling (`52f94b0c`, e2e red on the pseudolocale). The
   two `shareDiffDialog.*` entries are gone.
6. **Legacy behaviour that is pinned, not endorsed.** A restored identity
   whose private half does not match its public half is adopted: vetting
   recomputes the fingerprint from the public half only. `config:backup`
   shows its dialog before it reads the identity, so a closed dialog makes
   none. A refusal from the sealing core keeps the shape `{ error }` with no
   `ok`, because legacy main still reads it.
7. **No view writes the store.** The legacy views assigned its state. The
   store has eight small dialog actions for that, and the views' own bridge
   calls (rename, address, remove, rotate, destroy, own key) are store actions
   with tests of their own.
8. **Ranking moved to `Shared/Ui`.** `matchScore` and `rankedMatches` are what
   `utils/quickLook.js` called `scoreItem` and `rank`; it re-exports them.
   Recipient search uses them directly, so the picker and the quick look-up
   still agree on what a query finds.
9. **`MAX_KEEP_HOURS` is derived.** It was a second constant to keep in step
   with `MAX_TTL_MS`; it is `MAX_TTL_MS / 3 600 000` now.
10. **Eight notices moved into the catalogue.** They were template strings in
    the store. The wording is unchanged and the frozen suite pins it.
11. **Renames a reader will meet.** `ShareActions.vue` is `ShareButtons.vue`
    (it differed from `shareActions.ts` only by case); the picker's type is
    `PickerModel`; the store's state is `isSavingToShare`, `entryId`, `draft`,
    `snippet`, `pendingKey`, `pendingRemoval`, `lastAdded`, `isTrustedOpen`,
    `isKeyDialogOpen`, `isRotateOpen`, `isSending`.
12. **Files main loads standalone import with `.ts`.** The seed worker, two
    e2e specs and the theme sweep import module files directly, so their
    runtime imports carry the extension and `tsconfig.main.json` allows it.
    `utf8Length` moved to `Shared/Kernel` for the same files.
13. **`vitest.config.mjs` lost eighteen coverage entries** that named files
    earlier iterations had already deleted. They matched nothing.

### Iteration 13 — 2026-12-12 (`Merge`)

385 frozen cases (231 main, 154 window). Mutation: 85.08% and 82.66% on the
legacy code, 92.49% and 82.26% on the new. `npm run check`: 7,867 tests, 493
JavaScript files left. `make e2e`: 831 passed, 4 skipped. Theme sweep clean.

1. **Monaco stays out of the module.** The panes work through a `MergeEditor`
   port and a `Workbench` that makes one; `App/Renderer/mergeWorkbench.ts` is
   the only file that names the editor. A drawing is said in the module's
   words (`edgeClassName`, `rulerColor`, `isFixedAtEdges`) and the adapter
   turns it into the editor's, so the scrollbar lane and the stickiness enum
   are no longer under the frozen suite: `make e2e` covers them.
2. **The frozen suite runs on a fake editor** that holds text and moves
   decorations through edits. It implements the port, so the rebind dropped
   the Monaco-named shim.
3. **Actions that change state answer nothing.** `save` and `take` returned
   a boolean. The outcome is state now (`isSaved`, `error`,
   `isViewFileAnswered`) and the views read it.
4. **Getters became reader actions** (`remaining()`, `canSave()`,
   `isWalkShown()`, `isWalk()`, `current()`, `doneCount()`), as in the other
   converted stores. Legacy callers were renamed with them: `isOpen`,
   `isLive`, `merged`, `ancestor`, `hasMixedEndings`.
5. **Registration refusals are codes.** `git-missing`, `occupied` and
   `git-refused` map to catalogue keys in `GitToolSettings.vue`; main sent
   sentences before.
6. **Dropped, not converted.** `composeMerge`, `conflictCount` and
   `unresolvedCount` in `utils/mergeConflicts.js` had no caller. So had the
   launch counter beside the walk position.
7. **The kept pane widths keep their legacy shape**, `{ ours, result }` under
   `mergePanes`, so a split saved by the current release still applies.
8. **`shQuote` moved to `Shared/Kernel`.** The launcher scripts and the Cli
   module both quote for a shell.
9. **The cast allow-list takes globs.** One entry covers each module's
   `*Subject.ts` files.
10. **`eslintFence.test.js` uses `openWith` as its example slice**; `merge`
    is gone from `features/`.

### Iteration 14 — 2026-12-12 (`Snippets`)

288 frozen cases: 24 for the snippet file, 100 for the pure rules, 100 for
the store, 64 for the composables. Mutation on the legacy code: 92.13%,
93.57%, 90.84%, 91.87%. On the new: 94.23% (main), 84.27% (Domain), 89.54%
(store), 92.20% (composables). `npm run check`: 7,884 tests, 439 JavaScript
files left. `make e2e`: 830 passed, 4 skipped, and the one failure fixed and
rerun on its own. Theme sweep clean.

1. **`src/main/snippets.js` is a lender.** It starts the module with
   Electron's dialogs and the Sharing module's sealing under the Vault
   module's key derivation. Export and import answer a `Result`.
2. **The store's getters are reader actions** (`favorites()`, `others()`,
   `tagList()`, `defaultCount()`, `hasDiagrams()`), `add` is `create`, and
   the file actions answer a `Result`. `others` is what `listed` was; the
   reorder group is still named `listed`.
3. **Two regressions the unit suites could not see, caught by `make e2e`.**
   The snippets panel reached a group as `store[name]`, which was a getter;
   no row rendered and 271 specs failed. A scripted prop rename also hit the
   name field beside the tag row. A search for old member names has to cover
   bracket access, and a scripted edit one occurrence at a time.
4. **The dev-mode template check scanned only the legacy folder.** Every
   component moved since Iteration 2 had left it. `sfcTemplates.test.js` now
   scans `renderer/src`, `Modules`, `App` and `Shared`: 224 templates, up
   from 113.
5. **Entries are typed with what a file may lack.** `SnippetEntry` requires
   only what a row reads; `keptEntry` keeps each other field only as what it
   should be. A field this build does not know is dropped on read.
6. **The secret notice moved into the catalogue** (`snippetRow.secretNotice`).
   It was a string in `utils/`.
7. **Each composable takes the store and a small desk.** `App/Renderer`
   binds them (`snippetDesks.ts`, `snippetComposables.ts`). Components take
   the store as a prop, with no wrapper, so a parent's template ref still
   reaches what the tag field exposes.
8. **`Shared/Ui/t` takes a count beside named values**, for a plural with a
   number in it. `clampMenu` moved to `Shared/Ui`; `utils/tabMenu.js`
   re-exports it.
9. **Left legacy, each with a reason.** `RetagDiffDialog` is a Vault dialog
   around a Snippets view; `SnippetDocumentHead`, `SnippetNameField` and
   `useSnippetNameComplete` need the Cli module's name completion;
   `QuickLookResults` is the launcher's. They go with the app shell or
   their own iteration. `tabSnippets.js` and `snippetFileSave.js` are parts
   of the tabs store and wait for Iteration 16.
10. **`legacySize` lost two entries** (`snippetStore.js`, `useTagInput.js`),
    and `shared-legacy` lost `tagPath`, `snippetLanguages` and `entryAad`.

### Iteration 15 — 2026-12-13 (`Comparison`)

Frozen suites in `tests/Characterisation/Comparison`, each over 80% on the
legacy code by itself; the last two were the opening suite (23 cases,
90.87%) and the streamed view with drawing and the editor's options (35
cases, 89.58%). `npm run check`: 8,039 tests, 316 JavaScript files left.
`make e2e`: 831 passed, 4 skipped. Theme sweep clean, 6,040 measurements
across 20 themes.

1. **The main side is a lender.** `src/main/files.js` starts the module
   with Electron's dialogs and clipboard, the profile folder, the size
   limits and the Spreadsheet reader. Eight legacy main files are gone. The
   legacy renderer reads the file and stream channels through
   `legacyComparisonApi`. `exportTarget.js` is lent from legacy: it is
   ImageExport's.
2. **The line scanner is faster than the one it replaces** (about 35% on a
   million lines), and the digest alignment is byte for byte the same.
   `chardet` is declared in the dependency-cruiser table of packages an
   Infrastructure folder may import.
3. **Parsers are handed in.** The Domain imports no package and no other
   module, so YAML, XML, format detection and Mermaid are bound in
   `App/Renderer` (`lockPair`, `structureComparison`, `diagramModel`,
   `formatHintOf`).
4. **Four bugs the legacy code carried were fixed, each with a test that
   failed first.**
   - List members past the 200th place all read as one member in the
     structure comparison: the member's place was passed as a depth. An
     insertion there cascaded into changes.
   - A key named like something every map inherits (`toString`,
     `__proto__`) read as present on both sides.
   - A quote in a diagram label was written as a broken entity: the strip
     that followed took the entity's own semicolon. One frozen case had
     pinned that string and now states the working one.
   - Nothing else in the frozen suites changed.
5. **A quirk is pinned and kept.** Two leaves more than 200 levels below
   the last row the structure comparison draws cannot be told apart: the
   canonical form stops there. It is what bounds the recursion.
6. **`mermaidAPI.getDiagramFromText` is deprecated and still the only way
   to the parsed model**: `parse()` hands back the type alone. The one call
   carries a lint exemption with the reason beside it.
7. **The unified diff answers a `Result`** and is on both surfaces of the
   module. The Claude connection's differ is composed from it directly, so
   `LegacyClaudeServer` lost two fields.
8. **The structure adapter folded into `treeComparable`.** It had one
   caller and was never in the adapter registry.
9. **Two strings are still English in the Domain**, as they were in
   `utils/`: the HTML page's footer line and the placeholder names of a
   pasted side. They move to the catalogue with the store.
10. **`ComparisonView` keeps two of the store's own names** (`ready`,
    `renderSideBySide`) until the store converts.
11. **Ratchets.** 366 JavaScript files left, from 439. The comparison
    store's size entry went from 696 to 684.
12. **The store is actions only, and nothing writes its state from
    outside.** `createComparisonStore(ports)` takes six ports; the legacy
    getters are reader actions. Viewers tell it what they drew through
    `showStats`, `markDrawn`, `showAllStructure` and `setViewOption`, and
    the paste and command-line paths through `pasteText`, `overwriteLeft`
    and `blockFiles`. The legacy getters for the viewer kind, the semantic
    kind and the streamed flag fed each other and could read stale; the
    frozen suite reads them in the order that worked, and the typed store
    has a test in any order.
13. **Seven more defects of the legacy code were fixed, each by a test
    that failed on it first.**
    - `languageForName('a.constructor')` answered a function: an object
      was the lookup table. It is a `Map`.
    - `useVirtualRows` took its scroll listener off the box it had just
      been given, so the one it left kept it.
    - The streamed view kept whatever a read of lines answered, so lines
      read for a pair since replaced were shown as the new pair's.
    - The streamed view asked main for every span twice on opening: two
      watchers filled the window at once. Fills run one at a time.
    - The diagram viewer treated an empty ground as a chosen one in the
      conversion; `e2e/mermaid-theme` caught it before it was committed.
    - The grid's pane labels sat over the header row once they came in a
      slot: a stylesheet linked by `src` cannot mark slotted content as
      its own. `e2e/comparison-noslots` caught it in the closing run.
    - `e2e/diff-overwrite` stubbed the file picker in the shape the
      channel had before item 1 typed it, and had failed since. Its stub
      answers as the channel does. A spec that replaces a channel's
      handler has to be searched for whenever a channel's shape changes.
14. **The module is at 100% of statements, branches, functions and
    lines**, as asked on 2026-12-12. About a third of the gaps were
    fallbacks no input could reach; they were removed by restructuring
    and not excused. Routing the line scanner's byte read through a helper
    cost 60% on a 64 MB scan, so the hot loops read the array directly.
15. **Monaco and Mermaid stay out of the module.** The diff viewer works
    through a `DiffEditor` port and `App/Renderer/diffWorkbench.ts` is the
    one file that names the editor for it; Mermaid is loaded, drawn and
    parsed in `App/Renderer`. The diagram comparison's logic left its
    component for `useDiagramDiff`, which has its own tests.
16. **Viewers are handed a desk.** `ViewerDesk` is the comparison, the
    zoom, who takes a picture, the stream channels, the diagram desk and
    the editor's workbench; `comparisonViewerDesk.ts` binds it. The grid
    viewer is the Spreadsheet module's and takes a `GridViewerDesk`; the
    pane labels reach it in a slot, so neither module imports the other.
17. **Three things moved out of the module because two modules use
    them**: `useVirtualRows` to `Shared/Ui`, `rowWindow`, `rowOverscan`
    and `zoomedPx` to `Shared/Kernel`. The grid's row height and the
    change register are Spreadsheet's. The language select is Snippets'.
18. **The legacy stream calls are gone from the preload.** The renderer
    calls `openStream`, `streamedLines` and `closeStream` as they are.
19. **Twenty catalogue entries were added** for text that was English in
    source: the store's notices, the streamed viewer's one sentence, the
    replace dialog's four fragments, the diagram register's two, the
    sheet tabs' two and the viewer's title.
20. **Left for later iterations, with the reason.** `useCaptureRegion`
    and `diffScroller` are ImageExport's (16). `SnippetStatusBar`,
    `WaitingForSecond` and `SingleFileView` are tied to the legacy
    snippet editor's `useMonacoInput` and move with the shell (19).
    `useCopyAsFile`, `useWindowFocusRefresh`, `useFileDrop` and
    `useMonacoDiffPane` are the shell's or Snippets' composables (18).
21. **`e2e/open-with`'s log-trail case fails on a macOS host and passes
    in Docker**: the app writes its log to the system's log folder there
    and the spec reads the profile's. It was so before this iteration.

### Iteration 16 — 2026-12-13 (`ImageExport`, `Tabs`, `Settings`)

| gate                 | result                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run check`      | green at every commit; 8,023 unit tests at the close                                                                  |
| frozen suites        | ImageExport 7, Tabs 6, Settings 5; each scored on the legacy code alone before its freeze, the lowest at 88.6%        |
| mutation on new code | the tabs' store 96.5%                                                                                                 |
| coverage             | `src/Modules/{ImageExport,Tabs,Settings}` with no gap in statements, branches, functions or lines, `.vue` files apart |
| `make e2e`           | 831 passed, 4 skipped                                                                                                 |
| theme sweep          | 6,040 measurements across 20 themes, all above their floors                                                           |
| JavaScript left      | 232 files                                                                                                             |

1. **ImageExport's main side is a lender.** `src/main/diffImage.js` calls
   `startImageExport(ports)` and holds nothing else. The six channels are
   typed; the picture stays main's to hold and no channel hands it back.
2. **A picture of lines picked at the end of a long view showed the wrong
   lines.** The first strip was cut from the top of the column even when
   the band sat lower. `stripRect` takes the header only where the strip
   starts at the top; a test failed first. One frozen case's rectangle was
   corrected with it.
3. **Monaco stays out of ImageExport too**: the highlighter works through
   a `Tokenizer` port and the scrollers through a `Pane`, both bound in
   `App/Renderer`.
4. **The tabs' store takes the comparison on screen as a port.** It asks
   for a snapshot, hands one back, and is told when the comparison is
   cleared and before a file is brought into it; `useTabsStore.ts` binds
   that over the comparison store's actions, by name, checked against its
   type. The vault's cipher, the stored session and the two settings it
   reads are ports as well.
5. **Readers that were bare adjectives are questions or nouns**:
   `activeTab`, `isVisible`, `isUnsaved`, `isSessionRead`, and on the
   menu `isOpen` and `place`. A tab keeps the names a stored session
   holds it by (`diffSaved`, `transient`, `sample`, `untitled`, `dirty`).
6. **The session is written when the store's `liveDocument` changes.**
   That reader is the comparison's snapshot and whether it is saved, which
   is what a stored session holds, so the watcher needs no list of fields
   to keep in step.
7. **Three sentences left source for the catalogue**: the tab menu's five
   labels, the two notices of a full strip with "Close one first", and the
   line over the list of shortcuts. The titles `Untitled` and
   `Pasted text` are still English in the Tabs Domain: a stored session
   holds a tab's title, so translating them is a change to what is
   stored, and is left for the shell.
8. **A setting keeps the name the settings file holds it by**, behind a
   computed key where the naming rule would ask for a prefix.
9. **The Settings Domain is told what the machine says.** The system's
   ground, the platform's default binding, the most tools remembered and
   whether the app has a language reach `settingsStateFrom` as an
   argument; `settingsOutside.ts` gathers them. The architecture gate
   caught the one import of `Shared/I18n` that had slipped in.
10. **What a shortcut may be is `Shared/Kernel`'s**, for Onboarding and
    main ask it too; `shared-legacy/shortcuts.js` is gone. Main still has
    its own copy of the check in `quickLookCore.js`, pinned to the shared
    one by a test, until main converts.
11. **Two setters answer nothing now**: `setQuickLookShortcut`, whose one
    caller never read the answer, and the login item's, after which the
    Desktop pane asks the system again. The naming rule forbids a mutator
    that returns a value.
12. **Module components take the store they show**, and what two panes
    ask of main is bound in `App/Renderer/settingsDesks.ts`. Adding those
    adapters to the legacy settings shell tripped the naming ratchet,
    which is what sent them to the composition root.
13. **The shared settings stylesheet is the module's**, and the four
    legacy panes still link it from there.
14. **ESLint's sibling fence is built only where a slice has a sibling.**
    With one feature slice left the group was empty and the config
    invalid; `siblingFence` leaves it out, and the fence's own tests skip
    the sibling cases below two slices.
15. **Left for later iterations, with the reason.** The settings dialog,
    its draft, its navigation and the storage, backup, logs and git-tool
    panes compose nine modules and are the shell's (19), with
    `useDataDirMove`. `useSnippetInlineEdit`, `useSnippetTabs`,
    `useTabContent` and `useSavedDiffOpen` move with the snippet document
    (19). The legacy `vaultEncrypt` and `vaultDecrypt` on the preload have
    no caller in the app; `scripts/recapture-screenshots.mjs` still uses
    them, so they stay until the shell converts. `AppTooltip` is
    `Shared/Ui`'s (18).
16. **Four host-only e2e failures on macOS, all passing in Docker**:
    `open-with`'s log trail (as in Iteration 15), `onboarding-core`'s
    `Ctrl` key chip, `snippet-indent`'s paste with Ctrl+V, and one
    `snippet-file` case that passed alone.

### Iteration 17 — 2026-12-13 (`QuickLook`, `Onboarding`)

| gate            | result                                                                                                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run check` | green at every commit; 7,994 unit tests at the close                                                                   |
| frozen suites   | QuickLook 4 files, 113 cases; Onboarding 8 files, 152 cases; each scored on the legacy code alone, the lowest at 81.7% |
| coverage        | `src/Modules/{QuickLook,Onboarding}` and the new App bindings with no gap, `.vue` files apart                          |
| `make e2e`      | 831 passed, 4 skipped                                                                                                  |
| theme sweep     | 6,040 measurements across 20 themes, all above their floors                                                            |
| JavaScript left | 185 files                                                                                                              |

1. **QuickLook's main side is glue.** The launcher's size and place, the
   display under a point, the swap of its global shortcut and the policy
   of who holds focus are typed cores; `src/main/quickLook.js` keeps the
   Electron calls and the focus channel.
2. **The launcher is built on ports**, bound in
   `App/Renderer/launcherPorts.ts`; its row keys are `Shared/Ui`'s
   `useRowKeys`, as the sidebar will want them.
3. **The typed project cannot import a legacy `.vue` component**, so the
   launcher's window root (`QuickLook.vue`) and its compose sheet stay
   legacy shells over typed pieces until the shell converts (19).
4. **`quick-look-window-recovery` fails on the host without the
   migration too.** Bisected with `src/main` stashed, in a worktree at
   the iteration's base and at `main`: the same case fails on all three.
   Recorded, not fixed here.
5. **What the progress file stores keeps the file's names** (`offerTours`,
   `offer`, `on`), behind computed keys; the flags callers pass of a busy
   window ask their question, and a tour row says `isDone`.
6. **Snippets' example tag is handed in**, since modules do not import
   each other: a fresh profile is told by its library, which is given.
7. **The tours' store is on ports**: the progress file, the sample pair,
   the sidebar a tour or tip readies, and the window. The legacy
   `loadPersistedJson` types its fallback as an object, so the binding
   tells a missing file apart with a sentinel; `uiStore.openSettings`
   types its page as null, so the binding sets the two fields instead.
   The bridge type gained `appVersion` and `demoFiles`.
8. **The watchers that move a tour on live at the composition root.**
   They read the tabs, the comparison, the sidebar and the library, four
   modules, so `App/Renderer/watch*.ts` hold them; the coach mark, the
   cards and Show me are the module's, over the store and a desk.
9. **One small change of behaviour**: "Knew this already" with no tip on
   screen no longer writes a null into the known tips. The old store did;
   the next read of the file dropped it.
10. **Characterised, not changed**: an unknown placeholder in a target
    selector becomes an empty attribute, and Show me measures its target
    every frame while a tip card is up, pressed or not.
11. **Module code may not import `vue-i18n`**: the release card reads the
    locale through `Shared/Ui/activeLocale` and translates through
    `Shared/Ui/t`. The architecture gate caught it.
12. **The last feature slice is gone**: `src/renderer/src/features` is
    empty.
13. **Stryker's sandboxes were not in `.dockerignore`.** Runs stopped early
    left 1.6 GB in `.stryker-tmp`, which `make up` sent as build context
    until the Docker disk filled; it is ignored now.
14. **One host-only e2e failure on macOS, passing in Docker**:
    `onboarding-core`'s `Ctrl` key chip, as in Iteration 16.

### Iteration 18 — 2026-12-13 (`Shared/Ui` and remaining composables)

| gate            | result                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run check` | green at every commit; 8,282 unit tests at the close                                                          |
| frozen suites   | SharedUi 207 cases, AppComposables 112, Editor 151; each scored on the legacy code alone, the lowest at 88.2% |
| coverage        | every file the iteration wrote, with no gap in statements, branches, functions or lines, `.vue` files apart   |
| `make e2e`      | 831 passed, 4 skipped, after one regression found and fixed (finding 3)                                       |
| theme sweep     | 6,040 measurements across 20 themes, all above their floors                                                   |
| JavaScript left | 104 files                                                                                                     |

1. **Where each composable went decides itself by what it imports.** One
   that needs only Vue is `Shared/Ui`'s; the snippet document's four that
   need nothing else are Snippets'; one that binds a store, reaches
   several modules or touches Monaco is the composition root's, since
   Monaco is imported nowhere else.
2. **The typed code takes the narrow shapes it reads.** The legacy code
   duck-typed its events (a target with `closest`, a row with a bounding
   box, a window without `matchMedia`), and the frozen suites drive it
   with plain objects, so the typed signatures name the few fields used
   rather than whole DOM events.
3. **A fake can be too forgiving.** The window's drop handed
   `dragIdsFrom` the transfer's `getData` on its own; the browser's
   throws without its object, and no row dropped on the comparison
   opened. Ten e2e specs and the theme sweep caught it, the frozen
   suite's fake transfer did not. A test with a transfer whose method
   needs its object failed first (`9b37871f`). A fake of a browser
   object holds `this` as the browser's does.
4. **Save Snippet as File wrote a secret snippet's text to disk** when
   run from its shortcut: the legacy code asked a field a mounted tab
   does not have whether it was secret. Fixed with a failing test first;
   the frozen case that pinned it was corrected with the fix.
5. **Six sentences left source for the catalogue**: the copy-as-file
   notice, and the snippet draft's size refusal, its two repair notices
   and the name of an untitled diagram.
6. **Names now say what they answer**: `openSavedDiff` is
   `hasOpenedSavedDiff`, a draft's `copyContent` is `hasCopiedContent`,
   `ago` is `ageOf`, `readSidebarWidth` is `sidebarWidthOf`, and
   `useDataDir` is `useStorageFolder`. `copyFile` answers `'copied'` or
   `'refused'`, `presentationKeydown` takes an `isPresenting` question,
   and three component flags ask theirs: `isFlyout`, `isFilling`,
   `isStarred`.
7. **A pending fill's name is optional**, as a draft with no name has
   always sent it; the fill dialog falls back to its own.
8. **Characterised, not changed**: an age of 360 to 364 days reads `0y`;
   an armed button stays armed when it unmounts; the data folder is never
   asked again after a first miss; the history's diff pane keeps a
   language change until its text changes; the snippet's autosave drops
   tag colours; and the document menu's copy shows two notices in turn.
9. **The snippet document's composables came forward from Iteration 19**:
   they are composables, and this iteration's title is the rest of them.
   What is left is the shell's: `useCommands`, `useDataDirMove`,
   `useSettingsDraft`, `useSettingsNav`, the command registry, the palette
   and `props.js`, `uiStore` and `errorStore`, about fifty legacy
   components, and main and the preload.
10. **Iteration 21 was added at the maintainer's request**: coverage to
    100% across the whole project.

### Iteration 19 — 2026-12-13 (`App` shell), main and the preload

1. **Every main-side file was frozen before it moved**, at 80% of mutants
   killed or more on the legacy file alone: the fences (security 100%,
   links 97.8%), window, menu, quick look, tray and the error log (95.9 to
   100%), each module's lender (97 to 100%), the command line's routing
   (99.4%), the MCP process (97.4%) and the boot (90.5%). `src/main` and
   `src/preload` are gone.
2. **Five small modules were added where the map gave the shell
   channels**: `Links`, `ErrorLog`, `Tray`, `AppMenu` and `Presentation`.
   The lint rules allow no raw `ipcMain`, and the preload may import only
   module contracts, so a channel the preload exposes needs a module's
   contract.
3. **Every converted channel answers a Result**; a `legacy*Api` adapter in
   `App/Preload` maps each back to the shape the renderer read, so no
   renderer caller changed. The one e2e that asserted a wire shape,
   `url-snippet`'s refusal, asserts the Result.
4. **The preload's surface is frozen in an e2e**: 148 keys in the main
   window and the quick look window, the same before and after, and no
   `require`, `process` or `module` in either page.
5. **The preload's entry is its process's one IPC adapter**, beside
   `startModules.ts` in `channel-requires-schema`'s list, by D43. Pushed
   events and one-way sends stay plain channel names through a
   `PreloadPorts` interface, the pattern LAN and Runner already used;
   Shared/Ipc gained no new form. Payloads are forwarded, by D42.
6. **`LegacyMain` stays as the seam into `startModules`**, now assembled
   in typed code (`mainModules.ts`): seven frozen subjects drive the
   modules through it, and would skip the adapters they pin without it.
7. **Two bugs fixed, failing test first**: Windows bound no quick look
   shortcut, as the shortcut check did not know `Control` and refused the
   `Control+Alt+Space` default; and the launcher's `acceptsFirstMouse`
   misspelt Electron's `acceptFirstMouse`, so macOS dropped the first click
   on a launcher summoned over another app.
8. **Narrowings at typed seams**: a decrypted config whose plaintext is
   JSON `null` is refused as `not-a-config-file`; a non-string restore
   passphrase is `wrong-passphrase` without deriving; Sharing seals only
   with an identity it keeps and trusts only a key with both public
   halves; a runner request with no page is refused by name.
9. **Characterised, not changed** (reported to the maintainer, awaiting a
   decision): the link checks judge a trimmed or parsed URL and pass the
   raw one; zero-width characters slip the issue redaction; a URL with no
   path keeps its query in redaction and IPv6 is not redacted;
   `isSafeMailtoUrl` throws on a bad escape in the fragment and lets
   `?attachments=` pass; the update check reports downgrades; any
   non-empty `DIFFBRO_DOCKER` turns the sandbox off; the dev-mode origin
   check matches by prefix; there is no permission-check handler; only
   `will-navigate` is blocked; `webviewTag` and `webSecurity` are left
   implicit; Report an Issue does not await `openExternal`.
10. **Intermittents seen, all predating this work**: `cli.spec.mjs:300`
    (`create snippet -i`), `snippet-file.spec.mjs:53` with its file, and
    the clipboard staging unit test once.

### Iteration 19 — 2026-12-13 (`App` shell), the renderer

1. **No JavaScript is left under `src/` or `tests/`**; `src/` holds only
   `App`, `Modules` and `Shared`. `jsRemaining` and `namingDebt` are empty
   and stay as ratchets until Iteration 20; a probe `.js` in `src/` and in
   `tests/` failed `check:js`.
2. **The renderer core was frozen before it moved**: stores, the command
   registry, the palette, menus, persistence, the settings composables and
   Monaco's setup, 88.6 to 100% on the legacy file alone. `types.js` is
   gone, and `legacySize` is empty.
3. **Command rows live in `App/Renderer`, grouped by area**, not exported
   from each module's `renderer.ts` as this plan sketched: each row is
   handed the composition root's stores, which modules cannot name. The
   guard that every menu, tool and palette action resolves is kept.
4. **Placements that differ from the map, by D46**: the settings nav, git
   and log panes went to the Settings module (they render its own types and
   share its stylesheet), as did the storage and backup panes; the error
   report dialog went to the shell (it shows the App's error store and
   joins three modules' channels); `ShowInFolderButton` is `Shared/Ui` and
   emits `reveal`, the shell passing main only a store name.
5. **The pages sit beside their entries** in `src/App/Renderer`, the
   renderer's Vite root; both still build to `build/renderer/index.html`
   and `quicklook.html` with byte-identical CSP. The global stylesheets are
   `Shared/Ui/GlobalStyles`, beside the component sheets so the token guard
   reads exactly what it read before (170 stylesheets; the theme-depth
   report identical line for line; the design kit byte-identical). Two
   guards that would have skipped a missing folder now fail loudly.
6. **A `.vue` root is mounted through `createApp({ render: () => h(…) })`**:
   typescript-eslint cannot type a `.vue` import in a `.ts` file.
7. **Bugs fixed, failing test first**: the backup prune button read
   "Delete 2 backups ()", as vue-i18n took the size for options; the design
   kit script named stylesheets that had moved; `ToolbarOverflow`'s old
   validator checked a `ready` field the toolbar never sent.
8. **Text left source for the catalogue**: a pasted diff's name, the empty
   log's note, the saved diff's countdown words, Save and Update, and the
   backup panel's ages. English reads as before.
9. **Small narrowings**: launches forwarded from main with malformed
   payloads are dropped; a reorder that moves nothing no longer clears
   another row's mark; Home dates a snippet with no creation time by its
   last edit; the keys panel lost a stray empty `tags` attribute.
10. **Host e2e runs hidden, never visibly** (maintainer, 2026-12-13): a
    dev-server check opened a window against the real profile once; it
    changed only `window-state.json`. `CLAUDE.md` now says so. A partial
    host sweep (538 of 838) left `sharing.spec.mjs:178` and
    `sidebar-collapse.spec.mjs:22` and `:64` unclassified, for the Docker
    run to settle.
11. **Closed in Docker**: `make e2e` 834 passed and 4 skipped, none
    failed, so the three host failures above were the hidden host
    windows'; `make theme-sweep` clean, 6040 measurements across 20 themes.
12. **Left for Iteration 20**: `eslint.config.mjs`'s blocks for the old
    `src/renderer` folders and `FEATURES_DIR`, the dead `src/main` and
    `src/shared-legacy` coverage globs and tsconfig include, and
    `tests/renderer/sfcTemplates.test.ts`'s location.

### Iteration 20 — 2026-12-13 (close-out, mechanical half, by D64)

1. **`allowJs` is off for every source project.** It stays on in
   `tsconfig.tests.json` alone, `checkJs` off, because by D1 `scripts/`
   stays JavaScript and 16 tests import the `scripts/lib/*.mjs` they test
   (TypeScript refuses an `.mjs` import without it). It goes with the
   `scripts/` conversion D1 names as the follow-up. A `.ts` file in `src/`
   importing a `.js` file fails `vue-tsc` with TS7016.
2. **The spent ratchets are gone; lint holds what they held.** A last
   ESLint block fails any `.js`, `.mjs`, `.cjs` or `.jsx` under `src/` or
   `tests/`, with inline config off so no comment excuses one; the naming
   rules carry `namingDebt`'s guarantee and the size caps `legacySize`'s,
   with no exemption map left. `knownCycles` and `knipBaseline` stay as
   empty lists. Each replacement was shown to fail on a probe.
3. **Config names only the tree that exists**: the legacy `src/renderer`,
   `src/shared-legacy` and slice blocks are gone, `.js` left every glob for
   `src/` and `tests/`, and the slice fence's three cases with it; a module
   importing another is dependency-cruiser's `module-isolation`, shown to
   fail on a probe. `eslintFence` pins rule 3's fence over every renderer
   folder and rule 1's socket and web bans.
4. **Coverage floors** rose from 95/88/95/96 to 97/96/96/97 (statements,
   branches, functions, lines) against 97.81/96.6/96.38/97.86 reached,
   over every TypeScript file under `src/`.
5. **knip finds nothing; dependency-cruiser** reports no cycle, no orphan
   and no boundary violation across 3656 modules. `make e2e`: 834 passed,
   4 skipped.
6. **Left for the final close-out**: `docs/standards.md`, `CLAUDE.md` and
   the skills still name the removed checks (`check:js`, `check:naming`,
   `check-structure` and their lists); `e2e/toolbar-width.spec.mjs` cites a
   zoom cap in `src/main/menu.js`, which has no single successor.

### Iteration 22 — 2026-12-14 (the source grouped by concern)

1. **The tree is the signed-off one (D72)**, with no deviation: 1,793
   sources and 182 tests moved by `git mv` into concern folders, plus
   `Onboarding/Domain`'s 40 files into `Tip`, `Tour`, `Release`, `Progress`,
   `CoachMark` and `Sample`. `src/App` holds `MainProcess`, `WindowApi` and
   `RendererProcess` (D61–D63); the renderer's `Bridge` type is `WindowApi`.
2. **Each area moved in two commits**, the move and then the frozen suites'
   path rewrites alone, so every freeze stays reviewable; no assertion
   changed.
3. **The guards read the same files throughout.** Style discovery finds a
   `Styles/` folder at any depth, shown identical before the move (170 and
   174 stylesheets from 20 folders) and after each of the 24 stages through
   the mapping; the theme-depth report stayed identical line for line, the
   sweep's 66 surfaces unchanged, the coverage set 2,517 files with the
   same totals, and the built entries and both pages' CSP byte-identical.
4. **`check:folders` holds the shape (D70)**: no folder under `src/` over
   40 files directly, no file in an `App/*` root beyond the sign-off. Probes
   failed it; 40 exactly passes. The largest folder is
   `Modules/Sharing/Renderer` at 37, not regrouped under D67.
5. **Paths follow**: every config, the guards' scripts, the seed scripts,
   five e2e specs, hard rules 1 and 7, CLAUDE.md's red→green recipe, the
   skills and the docs. The LAN socket allowance still holds at the new
   depth, under `LAN/Infrastructure/{Connection,PrivateAddress}`.
6. **Closed in Docker**: `make e2e` 834 passed, 4 skipped; theme sweep
   clean, 6040 measurements; `mcp-smoke` passed.
7. **A pre-existing bug surfaced**: `scripts/seed-local.mjs` stops with
   "shareFilename is not a function", as `seed-worker.cjs` reads it from a
   `sealing` object that never carries it; already broken at `2e9ac1d8`.

### Iteration 21 — 2026-12-14 (coverage to 100%)

1. **Every file under `src/` is covered whole**, `.vue` included: 24,842
   statements, 15,555 branches, 9,156 functions and 21,169 lines. One
   floor of 100% on all four measures holds it; an untested probe file
   fails it. Measured first: `.ts` stood at 97.8/96.6/96.4/97.9 and the
   232 components at 12.1/1.3/0.8/13.9.
2. **Units reached all of it (D74)**: nothing needed e2e coverage, so none
   is counted and no dependency was added. Components mount with plain Vue
   through `tests/Shared/Ui/mountComponent.ts`.
3. **A fallback no input reaches is restructured, never excused** (a new
   Testing rule in the standards): closed unions end in `v-else`,
   indexing became iteration, and `Shared/Kernel` gained `fileNameOf`,
   `faultMessage`, `unwrap` (a never-failing channel's answer), `presentOf`
   (a template ref the template guarantees) and `groupOf` (a regex group
   that took no part). The LAN listener's private-address fence is
   `admitPrivate`, unchanged, now driven by a test from a private, a public
   and no address.
4. **Negative tests for the crypto paths** (rule 5): sealed shares
   tampered, expired and past `MAX_TTL_MS`; vault entries whose expiry
   moved after sealing; snippet files changed after signing; rotation's
   retired key decrypting only. Nothing sealed, signed or bound changed;
   the share roundtrip passes in Docker.
5. **Five slices ran in parallel worktrees**, by area. Two of them wrote
   their stand-ins before `unwrap` arrived, answering channels that cannot
   fail with a refusal main never sends; the shell's stand-in answers them
   as an empty profile.
6. **The seed script works again**: its worker had lost `shareFilename`
   when the sealing core converted; a test failed first.
7. **Noted, not changed**: the spreadsheet aligner's rebuilt suffix walk
   measured 30–40 ms against 14 ms on a 2,000×2,000 table under heavy load;
   the 10k-row stress run stays in its "ok" band at 340 ms.
8. **Closed in Docker**: `make e2e` 834 passed, 4 skipped; theme sweep
   clean, 6040 measurements.

### Final close-out — 2026-12-14

1. **The docs describe the tree as it is**: the standards (commands,
   hard rules re-anchored, "How the source is put together", names and
   classes, sizes, ratchets), `CLAUDE.md`, architecture, IPC security,
   security, glossary (MainProcess, WindowApi, RendererProcess, Module,
   Surface, Port, Channel, Result), README and the three skills. Stale
   paths in the docs fell from 149 to none that name a real file.
2. **Two claims were narrowed to what is enforced**: a size cap on every
   field that crosses IPC is a convention held in review, not a gate (of
   129 channel requests, 16 carry an uncapped string and 42 an unchecked
   `z.unknown()` field, 56 in all, recounted 2026-12-15); mutation targets are a
   hand-run rule, as `stryker.config.mjs` breaks on nothing.
3. **The upgrade test passed**: a v0.22.0 profile (rotated identity, five
   trusted keys, 31 snippets, 23 saved diffs, changed settings, backups)
   opens field for field in this release; shares open in every direction
   between the two, one through a retired key; backups restore either way;
   v0.22.0 still reads the profile after this release ran. Linux packaged
   smoke: 127 channels handled.
4. **Three bugs it found, all present in v0.22.0, fixed failing test
   first**: on Linux every launch fetched a spellchecker dictionary from
   the network, which the kill switch never saw, so the kill switch now
   turns every session's spellchecker off with no languages and a dead
   download URL, held by `e2e/offline-launch.spec.mjs` reading a net log; a
   configuration backup failed once any kept diff existed, as reactive
   tags crossed IPC; a restored backup lost its theme on relaunch.
5. **Not run, by the maintainer's choice**: the macOS-only
   `quick-look-window-recovery` spec and the macOS packaged smoke, which
   need visible windows. Windows is verified by CI's matrix and packaged
   job on the PR.
6. **`make e2e`**: 837 passed, 4 skipped.
