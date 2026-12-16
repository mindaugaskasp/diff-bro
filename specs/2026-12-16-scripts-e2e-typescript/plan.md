# #298 — scripts/ and e2e/ to TypeScript, e2e/ into tests/e2e/

Issue: #298 (follow-up to #291). Released as v0.24.1.

## Problem

`scripts/` (guards, seeders, sweep, hooks, release helpers) and `e2e/` (205
Playwright specs and 9 helpers) are the last JavaScript in the repo.
`tsconfig.tests.json` still needs `allowJs` because `tests/scripts` imports
`scripts/lib/*.mjs`. `e2e/` is flat: nothing says which module a spec tests.

## Decisions

| #   | Decision                                                                                                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | `e2e/` moves to `tests/e2e/`, mirroring `src/`: `Modules/<Module>/`, `App/<Concern>/` (the concern names the three App processes share), `Shared/Ui/<Area>/`; helpers in `tests/e2e/Support/`.            |
| D2  | A spec is named in camelCase for its flow, the folder carrying the module (`Modules/QuickLook/compact.spec.ts`). A timing budget is `*.perf.spec.ts`, and `make e2e-perf` selects by that suffix.          |
| D3  | One PR.                                                                                                                                                                                                  |
| D4  | The same strictness as `tests/`: strict flags, explicit return types, no `any`, the naming vocabulary, no `as` outside the allow-list. `scripts/` also takes `src/`'s size caps. No cast was needed: values crossing `evaluate` are typed `unknown` and narrowed. |
| D5  | `check:mirror` holds every folder under `tests/e2e/{Modules,App,Shared}` to a real folder in `src/`; `Support/` is exempt. Coverage per module is not required.                                           |
| D6  | v0.24.1 is released after the merge, so the converted release scripts (cask, release-verified, packaged smoke) run end to end.                                                                             |
| D7  | Every root config (`playwright`, `vitest`, `eslint`, `stryker`, `electron.vite`, `.dependency-cruiser`) goes to `.ts` where its tool reads one; an exception is named here with its reason.               |
| D8  | Electron 42 runs a `.ts` entry (Node 24 strips types), so `seed-worker`, `render-dmg-background` and `render-brand-assets` convert too. `e2e-displays.sh` and the JSON baselines are not JavaScript.     |

A spec that crosses modules sits with the module whose behaviour it asserts.

## Plan

- [x] `scripts/` to `.ts`, with every caller (`package.json`, `Makefile`, CI, hooks, Docker entrypoint) and `tests/scripts`; each guard proven to still fail on a planted fault
- [x] `tests/e2e/Support/` (the nine helpers), `playwright.config.mts`, `tsconfig.e2e.json`, an ESLint block for `tests/e2e`
- [x] Specs moved and converted (205 → 206: `json` split into the tool and the structural comparison)
- [x] Root configs to `.ts` (D7)
- [x] `check:mirror` for `tests/e2e` (D5); the no-JavaScript guard over `scripts/` and `tests/e2e`; `allowJs` gone
- [ ] `e2e/` deleted; CI shards, `make e2e`, `make e2e-perf`, `make theme-sweep`, `.gitignore`, `knip`
- [ ] Docs: CLAUDE.md, docs/standards.md, README, docs/architecture.md, the skills, memory
- [ ] `npm run check`, `make e2e`, `make e2e-perf`, `make theme-sweep` green; `/validate`, `/audit`; PR; v0.24.1

## Exceptions

- Stryker does not discover a `.ts` config, so `npm run mutate` names `stryker.config.ts`; Node strips its types.
- A tool that loads a root `.ts` config in its own Node process warns `MODULE_TYPELESS_PACKAGE_JSON`, because the root `package.json` is not `"type": "module"` (that would change how the main bundle loads). `scripts/lib/stdoutOf.ts` passes `--disable-warning` for the spawned tools.
- ESLint loads a TypeScript config through `jiti` (or an `unstable_` Node flag). `jiti` was already in the tree through vite and electron-builder; it becomes a declared dev dependency at the same version.
- In `tests/e2e/` only, a destructured parameter may be PascalCase, because an `app.evaluate` callback destructures the Electron module (`{ BrowserWindow }`). `diffbro/channel-requires-schema` is off in the two specs that stub a channel's answer in main's place (`App/BundleUpdate/updateNotice`, `Modules/Comparison/overwrite`).
- The theme sweep measures computed styles in the page, so it has its own project with DOM types (`tsconfig.sweep.json`); the rest of `scripts/` and `eslint-rules/` stay DOM-free.
- The Playwright config is `playwright.config.mts`, and `tests/e2e/` has a `{"type": "module"}` package.json: Playwright compiles a `.ts` file under a typeless root package as CommonJS, so `import.meta` would not load, and a CommonJS copy of `Support/workerEnv.ts` (through the config) would clash with the specs' ESM one.
- `@stryker-mutator/api` (already in the tree through `core`, same version) is declared, because `stryker.config.ts` imports its options type.
- `design/render/` stays JavaScript: it is the design kit's Playwright project, outside `src/`, `tests/` and `scripts/`.
