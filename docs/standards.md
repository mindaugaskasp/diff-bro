# Engineering standards

The rules this repo runs on. Most are enforced by `npm run check` — ESLint, the
style-token guard, the theme-depth guard and coverage floors — so a change that
breaks one fails the build instead of waiting for review. The rest are written
down because they were learned the expensive way.

DiffBro is an offline-only desktop diff viewer: Electron + electron-vite +
Vue 3 + Pinia + Monaco.

## Fixing a bug — read this before touching anything

**Non-negotiable, in this order, for every bug:**

1. **Write the test first and watch it FAIL.** Reproduce the bug in a test
   before changing a line of source. A regression test you have never seen fail
   proves nothing — it may assert something that was always true.
2. **Then fix the code.**
3. **Run the test again — it must now PASS.** Red → green is the evidence the
   fix works and the test guards it.
4. **If the test passed before the fix, the test is wrong, not the bug.**
   Rewrite it until it fails for the right reason, then start again at 2.

This covers UI defects too, not just pure logic: a visual or interaction bug
gets an **e2e** test (`e2e/`), driven the way a user hits it. When the defect is
a rendered property (colour, position, clipping, focus), assert the measurable
thing — a bounding box, a computed style, a contrast ratio — not a screenshot.

To prove an existing test really catches its bug, revert the fix, run it, see it
fail, restore the fix. That check is cheap and it is the only thing separating a
regression test from decoration.

## Commands

- `npm run dev` — run natively. `make test-env` / `npm run docker:up` — full
  app in Docker with noVNC at http://localhost:6080/vnc.html (loopback only).
- `npm run check` — lint + style-token guard + theme-depth guard + tests with
  coverage thresholds. **Run it before declaring any task done.**
- `npm run typecheck` (`vue-tsc -b`) / `npm run lint:fast` (oxlint, TypeScript
  only) / `npm run check:architecture` (dependency-cruiser) /
  `npm run check:unused` (knip) / `npm run check:js` / `npm run check:naming` /
  `npm run check:mirror` / `npm run check:case` (two paths that differ only in
  letter case) / `npm run check:folders` (no folder under `src/` holds more
  than 40 files directly; an `App/*` root holds only its signed-off files) —
  the gates the TypeScript migration added; all run inside `check`.
- `.githooks/pre-commit` and `.githooks/pre-push` run the fast gates before CI.
  `npm install` points git at them. They find Node through nvm when `PATH` has
  none, and refuse rather than skip.
- `npm test` / `npm run test:coverage` / `npm run lint` /
  `npm run check:styles` / `npm run check:themes` / `npm run format` —
  individually.
- `npm run build` — bundles to `build/` (NOT electron-builder's default;
  `buildResources` is `resources/`). Installers: `build:win` / `build:mac`.

## Hard security rules (non-negotiable)

1. **Offline guarantee.** The app never makes network requests. Never weaken
   the session-level kill switch, the CSP, `sandbox: true`,
   `contextIsolation`, the deny-all permission handler, or the
   `will-navigate` block in `src/App/MainProcess/Security/`. No telemetry, no
   auto-update, no CDN assets — ever.

   **Emailing a diff does not break this, because the app does not send.** It
   seals the file, hands a `mailto:` to the OS, and stops; the user's own mail
   client does the sending. An SMTP client was specced and rejected for exactly
   this reason — see `specs/2026-08-04-email-sharing/plan.md`. Note the trap it
   would have sprung: `installNetworkKillSwitch` filters
   `session.defaultSession.webRequest`, which is **Chromium traffic only**, so a
   main-process `tls.connect` would be invisible to it. The guarantee holds
   because nothing in main opens a socket, not because anything stops it. Any
   future proposal to add one starts from there.

   **The Claude connection does not break it either, for the same reason.**
   `diffbro mcp` is launched by the user's Claude app and speaks over stdio,
   so main still opens no socket; the data leaves through that app the way a
   sealed file leaves through the mail client. It is off until a signed grant
   says otherwise, never shares secret snippets or received diffs, and only
   proposes, never writes the library. See `specs/2026-10-23-claude-mcp/plan.md`
   and docs/security.md. HTTP/SSE and a local socket were rejected.

   **Running a snippet keeps the app itself offline, and says plainly what it
   does not cover.** Main still opens no socket. But the interpreter the user
   picked is a general-purpose program, not a fixed vocabulary like git's: a
   script they run has their access to files and the network, and nothing here
   fences it. That is the user's own act, off until they enable a language and
   pick the program. See `specs/2026-11-01-snippet-runner/plan.md` and
   docs/security.md.

   **Sharing on the local network is the one place main opens sockets, and
   it is fenced.** While Settings ▸ Integrations ▸ Network ▸ Share on this
   network is on (the default), main opens an mDNS socket (UDP 5353, TTL 1) and
   one TCP listener. The fences:
   - Both live in `src/Modules/LAN/Infrastructure/` and nowhere else: `net` and `dgram` are
     lint-banned outside it, and `http`, `https`, `http2` and `tls` everywhere.
   - The TCP listener binds to private interface addresses only, never
     `0.0.0.0`. The mDNS socket listens on UDP 5353 on every interface, which
     multicast needs, and drops any packet from a non-private address.
   - A connection from a non-private address is dropped before a byte is read,
     and every frame is size-checked before it is buffered.
   - Nothing reaches the internet, and turning the setting off closes both.

   What travels is a public key or the same sealed envelope a `.diffbro`
   carries. The maintainer accepted this amendment on 2026-11-17, over a
   shared-folder drop box that would have kept the rule whole. See
   `specs/2026-11-17-lan-sharing/plan.md` and docs/security.md.

2. **New dependencies need a network audit.** Before adding any package:
   confirm it makes no runtime network calls, then run `npm audit`. Prefer
   zero new production dependencies. `yaml` (structure-aware comparison) passed
   this: zero runtime deps, no network/`eval`/`child_process` in its shipped
   code, no install scripts, clean audit. Parsing runs with `maxAliasCount` so
   an anchor bomb cannot expand.
   `monaco-editor` 0.57 brought `marked` and an exact `dompurify@3.4.15` into
   the bundle. Both are pure, with no network and no install scripts. npm hoisted
   that pinned copy over Mermaid's, which put a critical DOMPurify advisory into
   shipped code. The `overrides` entry gives Monaco the patched version; drop it
   once Monaco's own pin is past the advisory.

   **The TypeScript migration's tooling, audited 2026-12-10** (#291,
   `specs/2026-12-10-typescript-migration/plan.md`). "Clean audit" here means
   _adds no advisory_: the tree already carried 19 before these, and carries 19
   after them (21 with StrykerJS, below). No package below has a `preinstall`, `install` or `postinstall`
   script, and the lockfile gained no `hasInstallScript` entry and no
   deprecation.

   | package                                                | ships in the app | finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
   | ------------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `zod` 4.6.7                                            | **yes**          | Zero runtime dependencies, no network, no `child_process`. It reaches the `Function` constructor in three places, each through an alias (`const F = Function`) that `no-new-func` cannot see: the `allowsEval` probe, the object fast path, and the opt-in `zod/compile` entry. `z.config({ jitless: true })` switches off the first two; it must run before any schema is constructed, because an object schema reads the flag once, when it is built. `zod/compile` is never imported. |
   | `typescript` 6.0.3                                     | no               | Pure JavaScript, no dependencies. 7.x is not usable yet: it has no JavaScript compiler API, which `typescript-eslint` (peer `<6.1.0`) and `vue-tsc` both need.                                                                                                                                                                                                                                                                                                                           |
   | `vue-tsc` 3.4.1                                        | no               | No network use. Its Volar dependencies carry language-server transport code (`vscode-jsonrpc`) that the CLI never starts.                                                                                                                                                                                                                                                                                                                                                                |
   | `typescript-eslint` 8.75.0, `@typescript-eslint/utils` | no               | No network use. Supports ESLint 10.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
   | `oxlint` 1.97.0, `eslint-plugin-oxlint` 1.97.0         | no               | A prebuilt native binary per platform, so its source was not read; the JavaScript wrapper has no network code. The two are pinned with `~` because the plugin's peer range is the linter's exact minor.                                                                                                                                                                                                                                                                                  |
   | `eslint-plugin-unicorn` 80.0.0                         | no               | No network use; needs ESLint 10.4 and Node 22.13.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
   | `dependency-cruiser` 18.9.1                            | no               | No network use.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
   | `knip` 6.55.0                                          | no               | No network code in its JavaScript; `oxc-parser` and `oxc-resolver` are prebuilt native binaries.                                                                                                                                                                                                                                                                                                                                                                                         |
   | `@types/node` 24.19.2                                  | no               | Types only, and already in the tree through Electron.                                                                                                                                                                                                                                                                                                                                                                                                                                    |

   **StrykerJS 10.1.1 (`@stryker-mutator/core`, `vitest-runner`) was accepted
   by the maintainer on 2026-12-10 with one override.** It pins `qs@6.15.1`
   exactly through `typed-rest-client`, which carried four moderate advisories;
   the `overrides` entry gives that client a patched `qs`, and both then audit
   clean. Drop the entry once Stryker's own pin is past them. What remains,
   knowingly: the audit total reads 21, not 19, because Stryker's two packages
   inherit the `minimatch` advisory ESLint already carries; it keeps an HTTP
   client for its dashboard reporter and `stryker init`, neither of which is
   used (`stryker.config.mjs` names its reporters); and every run opens a TCP
   log server with no bind address for as long as it lasts. Dev-only, run by
   hand per module, never in `npm run check`.

3. **Renderer never touches Node or Electron.** All fs, dialog, and crypto
   work lives in the main process behind small, validated IPC handlers.
   The renderer talks only to `window.api` (preload). ESLint enforces this
   (`no-restricted-imports`) — do not disable the rule.
4. **Keys never cross the IPC boundary.** Vault crypto goes through
   `vault:encrypt`/`vault:decrypt`; identity private keys stay behind
   `safeStorage` in userData. Never add an IPC handler that returns key
   material to the renderer.
5. **Crypto invariants** (see `src/Modules/Sharing` and `src/Modules/Vault`):
   sealed shares are sign-then-encrypt, bound to the AUDIENCE (the sorted,
   digested recipient set — see `audienceOf`) in both the signature
   (payload ‖ audience) and the content GCM AAD, with each per-recipient
   wrapped content key additionally bound by `format ‖ recipient-fp ‖ audience`.
   Never weaken that to a single fingerprint, and never let the list travel
   unbound; saved-diff metadata
   is authenticated as AAD; a retired identity key DECRYPTS only — never sign or
   seal with one, and never let rotation destroy it silently, which would orphan
   unopened diffs; a rotation record is signed by BOTH keys and is ADVISORY, so
   the predecessor's signing key comes from the local trust store and never from
   the file being imported; expiry is capped at ONE WEEK (`MAX_TTL_MS` /
   `MAX_KEEP_HOURS` — keep the two in step) and enforced on both the sealing
   and opening side. The sender picks the window and the recipient gets that
   same window; a `.diffbro` has no replay protection by design, so this
   ceiling IS the replay window. Any change to these files requires
   updating `tests/` in the same change AND re-verifying the share
   roundtrip in the Docker env.
6. **Untrusted input is hostile.** Files chosen for import (`.diffbro`,
   `.diffbrokey`) get size caps, shape validation, and recomputed
   fingerprints before use. Keep it that way for any new import surface.
7. **Leaving the sandbox is fenced in main.** `shell.openExternal` has exactly
   three call sites, all of which confirm with the user first: `src/App/MainProcess/AppMenu/reportIssue.ts`
   (Report an Issue — `buildIssueUrl.ts` owns the origin and path; the renderer may
   pass an error message for the prefilled title, never a URL, and that message
   is anonymised, capped and `URLSearchParams`-encoded so it cannot add a
   parameter or a fragment) and
   `src/Modules/Links`, which validates a renderer-supplied URL in the MAIN
   process — Claude links against the strict claude.ai allowlist, a URL
   snippet's link against an http(s)-only scheme check (`isSafeExternalUrl.ts`). The
   scheme check is the fence: openExternal will otherwise open a local file, run
   a script handler, or launch another application. Adding a fourth call site
   needs the same treatment. The third is `src/App/MainProcess/Mail/mailLent.ts`, which lends the
   call to the mail hand-off (`src/Modules/Mail`, `MailHandoffService`):
   the `mailto:` is BUILT in main from validated parts (`buildMailto`, addresses
   resolved from the trust store, never from the renderer) and checked on the way
   out by `isSafeMailtoUrl` (`src/App/MainProcess/Mail/`) — `mailto:` scheme only, and an
   `attach`/`attachment` parameter is REFUSED rather than ignored, because some
   clients once honoured it and it turns a mailto: into "read this local file and
   send it". The renderer supplies fingerprints and text; it never supplies a URL.
   **URL snippets are local-only**: `_bundle` and
   `restoreBundle` drop them, so a link can never arrive in a shared bundle and
   be opened with one click.

   Four sibling surfaces hand a PATH to the OS rather than a URL, and are
   fenced the same way. `shell.showItemInFolder` has three call sites —
   `mailLent.ts`, which reveals the sealed file it just wrote; `src/App/MainProcess/ErrorLog/revealLog.ts`
   (`log:reveal`, which also uses `shell.openPath`); and `src/App/MainProcess/Vault/vault.ts`, which
   lends it to the Vault module (`store:reveal`, Show in folder on a saved
   diff or snippet row). `shell.openPath` has one more at `vault.ts`
   (`datadir:reveal`). In all of them the path is COMPUTED IN MAIN and the
   renderer names no file: `store:reveal` takes a store NAME, and
   `revealableStoreFile` (`src/Modules/Vault/Domain`)
   allows only `vault` and `snippets`, so a traversing or absolute name, or any
   other store, is refused before a path exists. `mailLent.ts` reveals the sealed file it just wrote — the path is the one main computed, never round-tripped through
   the renderer, and there is no handler that reveals an arbitrary one.
   **Copy as file** (`src/Modules/Clipboard`) stages bytes and puts the staged path on
   the clipboard; `clipboard:writeFile` takes **bytes and a display name, never a
   path**, so the renderer cannot name a file to stage, read one back, or learn
   the staging directory. Windows cannot use `writeBuffer` at all: it is not
   additive (each call REPLACES the clipboard, so the descriptor pair
   `FileGroupDescriptorW` + `FileContents` can never coexist — verified, only the
   last format survives), and the predefined `CF_HDROP` has no name to register,
   so writing under that name mints a private format nothing outside the app can
   paste. The `FileGroupDescriptorW`/`FileContents` route was tried and shipped
   before this was understood; it does not work — do not restore it. Instead
   Windows shells out to `powershell.exe … SetFileDropList`
   (`windowsFileDropListCommand`), which writes the genuine `CF_HDROP` the shell
   reads. That subprocess is fenced like any other sandbox exit: the path is
   computed in MAIN and passed by ENV (`DIFFBRO_CLIP_PATH`), NEVER interpolated
   into the constant `-EncodedCommand` script, so no renderer-supplied string
   reaches a command line; it opens no socket. It fails closed under Constrained
   Language Mode (returns an error, never a half-written clipboard). The macOS and
   freedesktop flavours still use `writeBuffer` because their format names ARE
   registered and their last-written format is the one the file manager reads.
   Staged copies live in a `0o700` directory under the OS
   temp dir, are pruned after 30 minutes, and are swept both on `will-quit` and
   on next launch — the second sweep because a crash skips the first, and a
   snippet's plaintext surviving a reboot in `/tmp` is the failure that matters.
   A **secret snippet refuses Copy as file** for the same reason: its guarantee is
   that the contents never land somewhere readable, which a volatile text
   clipboard honours and a file on disk does not.

   The Claude connection's MCP server adds no sandbox exit: no `openExternal`,
   and no path handed to the OS. Its inbox and grant paths are computed in main.
   The one exception is the launch macOS delivers to it by mistake:
   `forwardLaunches.ts` passes it to `/usr/bin/open -n -a` for its own bundle,
   through `execFile`, with only the `open-file` paths macOS sent and nothing
   from the Claude app.
   **Connect** in Settings ▸ Integrations adds two, both confirmed in main
   (`src/Modules/Claude`: `AppConnectService`, `ClaudeAppsGateway`):
   - an `execFile` of the user's `claude` CLI, found at fixed install paths,
     with an argv built in main;
   - a merge into Claude Desktop's config, which is backed up and never written
     over a file that did not parse.

   The renderer names only the target, never a command or a path.

   **Running a snippet** (`src/Modules/Runner`: `RunService`,
   `ProgramRunnerGateway`) spawns the interpreter the user chose, and
   `ProgramChoiceService` is where it is chosen. The program
   reaches main one of three ways, and the renderer never hands main a path it
   adopts unchecked:
   - **Detected**, only after the user confirms enabling (or presses Find again
     while the language is on): main scans the `PATH` dirs plus fixed per-OS
     dirs (`ProgramFinderGateway`; Homebrew is listed outright, because a Dock launch
     has a minimal `PATH`) with `fs`, never a shell, and asks each candidate
     `--version` through `ProgramRunnerGateway`'s `execFile`. The Windows Store alias and
     macOS's `/usr/bin/python3` without the Command Line Tools are skipped
     unrun: both open an installer. The renderer picks one by **index** into
     main's own list, never by path.
   - **Browsed**, in main's own file dialog.
   - **Typed**: main refuses it unless it is absolute, not a UNC path, and an
     existing executable regular file (`typedPathRefusal.ts`), then confirms it in
     a native dialog that shows the path BEFORE anything runs, and only then
     asks it `--version`.

   Every route must answer `--version` as that language, and only `run:enable`,
   after main's warning, turns a language on. The choice is kept in a main-only
   file no `store:save` can reach. A run sends a language and code, never a
   path, an argument or a command; the argv is fixed per language, there is no
   shell, and the code goes over stdin with no temp file. curl is the one
   exception: it reads no program, so main splits the snippet into argv
   (`curlArgs.ts`) and refuses anything a shell would act on rather than
   interpreting it. Main refuses a
   language that is not enabled and a snippet id that is secret. The first run
   ever is confirmed in main. Because the code comes from the renderer, a
   compromised renderer can run what it writes once a language is enabled:
   enabling is the fence, not the text.

8. **No injection sinks.** `v-html`, `eval`, `new Function`, `innerHTML`
   are banned (ESLint-enforced). User-influenced strings render only
   through Vue text interpolation.

## The guides this repo follows

Four references, cited rather than installed — the rules below are the
enforceable subset, and these are where the reasoning behind them lives:

| guide                                                                                                  | what it is cited for                                                                                                  |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [clean-code-javascript](https://github.com/ryanmcdermott/clean-code-javascript)                        | the primary reference. Variables → naming, Functions → size and argument count, Classes/SOLID → single responsibility |
| [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)                            | the module-level SRP argument (structure by component, not by layer)                                                  |
| [javascript-testing-best-practices](https://github.com/goldbergyoni/javascript-testing-best-practices) | this repo has shipped a test that never failed and an assertion that guarded nothing                                  |
| [Airbnb §23 Naming Conventions](https://github.com/airbnb/javascript#naming-conventions)               | the **naming section only** — never the config. Prettier owns formatting here                                         |

**What the build enforces, and what it cannot.** A standards doc that implies
lint carries the design rules is worse than one that admits which line the
reviewer holds:

|                | enforced by `npm run check`                                                                                                                                                                  | written convention, checked in review                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **naming**     | `camelcase` · `new-cap` · `no-underscore-dangle` (src only) · the `vue/*-casing` rules, which now FAIL rather than warn (`--max-warnings 0`)                                                 | intent-revealing names — see **Naming a function by what it gives back** below |
| **size**       | `max-lines-per-function` 60 and `max-lines` 250 on `src/**/*.js`, matching the cap `.vue` already had · `complexity` 10 · `max-depth` 3 · `max-params` 4 · `sonarjs/cognitive-complexity` 15 | — length is the one thing lint expresses completely                            |
| **separation** | `check-architecture.mjs` (import cycles and module boundaries, through dependency-cruiser) · `no-restricted-imports` layering · the size caps as the proxy                                   | which pattern applies: adapter, `DialogShell`, tools registry, composable      |

### Do not reinvent what a package already does

**If a well-maintained package already solves it, use the package** — hand-rolled
date maths, parsers, diff algorithms and schedulers are where the subtle bugs
live. The only grounds for writing it yourself are the security rules below, and
they are grounds often enough that this is a judgement, not a rubber stamp:

- **Rule 1 and 2 come first.** A dependency that makes a runtime network call,
  ships an install script, or drags a transitive tree you cannot audit is
  refused however good it is. Run the network audit and `npm audit` BEFORE
  writing any integration code, not after.
- **Weigh it against what it replaces.** Eleven production dependencies is the
  current count; a package that saves twenty lines is rarely worth an audit
  surface. A package that saves a _class of bug_ — timezone arithmetic, zip
  inflation bounds, YAML anchors — usually is.
- **Say which one you rejected and why.** `yaml` was taken (zero runtime deps,
  no network/`eval`/`child_process`, clean audit); an SMTP client was rejected
  because sending breaks the offline guarantee. Both decisions are written down,
  and a future proposal starts from them rather than re-deriving.

When the answer is "write it ourselves", the reason belongs in a comment at the
implementation, so the next person does not redo the evaluation.

### Naming a function by what it gives back

A call site should say whether it is asking a question, fetching a value, or
changing something — without opening the function. Three rules, checked in
review:

1. **A function that RETURNS a value says so in its name.** Either a verb phrase
   for the work it does (`readTrusted`, `parseStructured`, `buildMenus`,
   `resolveAdapter`, `encodePublicKey`) or a noun phrase naming the result
   (`toolRows`, `visibleStructureRows`, `decryptionIdentities`, `sectionOrder`).
   Never a bare adjective or past participle — `finite`, `same`, `skipped`,
   `changed` read as variables already holding a value, so `if (skipped(tab))`
   scans as a comparison against a flag rather than as a call.
   **`get` is not a required prefix** and is usually noise: `getToolRows()` says
   nothing `toolRows()` does not. Reserve `get*` for a genuine accessor that
   hides work behind a property-like read (`getIdentity`), and `fetch*`/`read*`
   /`load*` for something that goes to disk, IPC or the OS.

2. **A boolean reads as a question**: `is`/`has`/`can`/`should`/`will`/`may`.
   `isSameRect(a, b)`, `hasSplitPanes(store)`, `canCompareDiagram`,
   `shouldOpenSemantic(store)`. A predicate named as a statement is the most
   common miss — it is why `same`, `finite` and `skipped` were renamed.

3. **A function that MUTATES is an imperative verb and does not double as a
   getter**: `setTheme`, `markSaved`, `togglePin`, `dismissFormatHint`. A `set*`
   that also returns a computed value is doing two jobs; return `void` (or a
   plain ok/error result) and expose the value as its own reader. Pinia actions
   follow the same rule — the store's getters are the readers.

**Two rules for the ratchets, and they are the whole point.**

- `scripts/lib/legacySize.mjs` holds one **exact** measurement per file that was
  already over a cap. The entry permits what exists and **not one line more** —
  add a line to `registerShareIpc` and the build fails. **Beat a cap and delete
  your entry**; `check-structure.mjs` fails on a stale one, so the map cannot rot
  into permanent permission. **Never raise a number.**
  `node scripts/check-structure.mjs --retighten` lowers them for you and refuses
  to raise one.
- `scripts/lib/knownCycles.mjs` holds the known import cycles, found by
  dependency-cruiser (`npm run check:architecture`). A new cycle fails; a known
  cycle that **disappears** also fails, so removing one is proven rather than
  claimed. The list has been empty since the vault store converted: keep it so.
- Three more arrived with the TypeScript migration (#291), on the same contract:
  `scripts/lib/jsRemaining.mjs` lists every `.js` file left under `src/` and
  `tests/`, so **a new `.js` file fails**; `scripts/lib/namingDebt.mjs` holds
  the naming violations in code not yet converted, one count per file;
  `scripts/lib/knipBaseline.mjs` holds the unused exports and dependencies knip
  found on arrival. `--prune` and `--retighten` shorten and lower them. None
  can add an entry or raise a number, and a TypeScript file never gets one.

## How a feature is put together

Four rules, and they are what stops the grab bag re-forming. `diffStore` reached
1509 lines, 54 state keys and 93 actions because there was nowhere else to put
anything:

1. Everything a feature owns lives in `src/renderer/src/features/<name>/` —
   `<name>Store.js`, `index.js` (its only importable surface), `components/`,
   `components/styles/` — and nothing of it lives anywhere else. The store is capped at 250 lines like any
   other file.
2. A slice may import the core (`stores/`), `utils/`, `composables/` and shared
   `components/`. It may **not** reach into another slice's internals — only its
   `index.js` — and **the core may not import a slice at all**. Both are lint
   failures; the second is also what `check-architecture.mjs` catches as a cycle.
3. Anything a menu, shortcut, palette entry or tool tile can
   trigger is a row in `utils/commands.js`, **not** a new action on the core.
   Handlers receive the stores they need, so the registry stays pure and the core
   never reaches sideways. `commands.test.js` fails if an action named by
   `menus.js`, `TOOLS` or the palette resolves to nothing.
4. Its tests mirror its path under `tests/renderer/features/<name>/`.

State that many features raise and none owns — dialog visibility, the palette,
the theme — is **core** (`stores/uiStore.js`, `stores/settingsStore.js`), not a
slice.

Adding a slice needs no build wiring: the style and theme guards discover
`features/*/components/styles` themselves (and, under the new layout, every
`Styles/` folder under `src/` at any depth), and the coverage set includes
`features/**/*.js`. That discovery is deliberate — a hardcoded list is how a
directory move passes CI while silently removing enforcement.

## Coding standards

- Prettier (`.prettierrc.json`: no semicolons, single quotes, width 100)
  and ESLint (`eslint.config.mjs`) are the style authority — run
  `npm run format` rather than hand-formatting, and never commit code that
  fails `npm run check`.
- Vue SFCs use `<script setup>` and keep their CSS in a sibling file, linked
  as `<style scoped src="./styles/<Name>.css">`. A component is capped at
  **250 lines**, its template at 120 and its script at 100 (ESLint
  `max-lines` + `vue/max-lines-per-block`) — past that, split the markup into
  child components and move logic into `composables/` or `utils/`. Raising a
  cap is not the fix.
- Layering, ESLint-enforced: `utils/` is pure (no Vue, no stores, no
  components) so it stays unit-testable; `composables/` may use Vue and
  stores but never imports a component. `complexity`, `max-depth` and
  `max-params` (4 — pass an options object instead) apply everywhere, and
  `eslint-plugin-sonarjs` flags duplicated functions and cognitive load.
- The design system lives in `src/Shared/Ui/GlobalStyles/`: `tokens.css` (colors + the
  radius/type/spacing/control-height scale) and `ui.css` (shared `.btn*`
  classes and the `.dialog*` layer). Buttons opt into `.btn` + a variant.
  `npm run check:styles` (scripts/check-style-tokens.mjs) fails the build on a
  hardcoded color, font-size or radius in `components/styles/` — add a token
  rather than a literal, or `/* token-exempt: reason */` when a literal is
  genuinely right. New UI must be checked in EVERY theme — see the
  design-proposal rule below, not just the two you happen to have open.
  `make theme-sweep` (scripts/theme-sweep.mjs) is how a NEW surface is checked:
  it drives the app through all 20, reads the COMPUTED colours off the live DOM
  and holds each pair to a floor declared per probe. `check:themes` holds the
  tokens; this holds what they compose into — a label on a `color-mix` chip, a
  control in its unset state. Add a surface to `SURFACES` when you build one.
- **A resting control is plain; only the primary is filled, and `.btn-ghost` is
  only ever the dismissive twin.** The minimalist redesign (#144, Q1) took the
  resting `.btn` down to its label: `--btn-rest-face` and `--btn-rest-edge` are
  transparent and there is no lift. What says "this is a button" is position (a
  toolbar, a dialog's action row), the label or icon at full ink, and the hover
  face, a soft wash of the theme's ink that steps the `--btn-face-hover` (10%) /
  `--btn-face-press` (16%) ladder. The accent stays off a plain hover: no ring,
  and NEVER on the label (it scores below 4.5:1 on five themes). An open toggle
  (`.btn.active`) keeps the accent keyline. `.btn-primary` keeps its fill and lift: at most one per group. A
  Cancel or Close beside a primary is `.btn-ghost` (dim ink); a neutral action
  with no primary beside it is a plain `.btn`. Off is dim ink, no hover and
  reduced opacity. contrast and beacon keep the resting keyline
  (`--btn-rest-edge: var(--btn-edge)`, `--btn-off-edge: var(--border)`), because
  a hard edge is their contract. `npm run check:themes` holds the hover face to
  1.15 against the panel, the label on it to 4.5, and those two themes' resting
  keyline to 3:1. `--btn-face` and `--btn-edge` themselves are unchanged: other
  surfaces (segmented controls, theme tiles, callouts) use them as a selected
  face and a visible keyline.
- **Type is one stack and three weights.** `-apple-system, 'Segoe UI',
system-ui, sans-serif`, at `--font-md` 13px, `--font-sm` 12px and
  `--font-xs` 11px. Weights are 600 for titles, headings and the primary
  button, 500 for button, tool and tab labels, and 400 for rows and body text.
  Never a fourth weight: 640, 650 and 700 had crept in until every label was
  bold and nothing stood out.
- **A UI/UX proposal is not a proposal until it has been checked against every
  supported theme.** `themes.css` ships 20 — light, dark, solar, neon, nord,
  sepia, dim, beacon, meridian, linen, bloom, nyan, matrix, contrast, volcano,
  amber, tide, ember, graphite, vector — and eight are light-ground. A design validated on one or two is a redesign waiting to
  happen, and redoing it costs far more than checking it would have. Before
  proposing OR building any visual change: read the real token values out of
  `themes.css` (parse them, never guess), render the idea against all 20, and
  say per theme where it breaks and why. Hardcoded colour is the usual culprit —
  a black rim plus a white top highlight is a dark-panel idiom that dies on
  every light theme; express it through `--border` / `--text` / `--shadow-rgb` /
  `--accent` so it re-tints itself. Two themes carry a contract, not a palette:
  `contrast` (`--border: #111111`) and `beacon` (`--border: #e0e0e0`) use a hard
  keyline deliberately, so anything that removes or softens a border is
  disqualified there and `npm run check:themes` is right to fail it. High-chroma
  accents (`matrix` #00ff41, `nyan` #ff2ecb, `neon` #22d3ee) turn any
  accent-tinted glow into a halo. A finished proposal carries the per-theme
  verdict, the exact token-driven CSS, and the trade-offs; a single-theme mockup
  is not a proposal.
- **A library row is a type icon over its kind, the same one everywhere it is
  listed** (#276). A saved diff or snippet leads with `rowKind`'s icon in a
  `.glyph-well.row-well`, hued by what the item is (`snippet`, `diff`,
  `received`), in the sidebar, on Home and in Quick Look. Its second line always
  starts with the kind word, so no row is half empty; then placeholders, then
  tags as `.tag-word`. Letters in place of the icon were tried and were the
  quietest thing in the row. A tag header is quiet (`--font-xs`, `--text-meta`)
  so the items lead: open, it shows no count and its chevron only on hover or
  focus; collapsed, it always shows both. Rows sit `--row-gutter` from each edge,
  and a header's label and a row's icon share the `--list-inset` line. A colour
  the reader picked tints the row 8% and fills its well; a stronger wash with a
  side bar read as a selection.
- **A tile is an icon over its name, and nothing else at rest.** `.tile`
  (ui.css) is for a grid of destinations: the Tools panel, and Home's pinned and
  quick-tool tiles, three to a row. It has no face, edge or shadow at rest (#144,
  Q7); the hue-tinted `.glyph-well` is its affordance. Colour lives in the well,
  legibility in the glyph (`--glyph-*` is 30% hue, 70% ink), and the theme sweep
  holds the glyph on its well to 4.5. The name is one line, cut with an
  ellipsis, so every tile in a row is the same height; a name that can run long
  carries itself in `data-tip`. The three hard-keyline themes keep an edge
  through `--tile-edge`.
- **Hover changes the face, and on a raised control the edge or lift too.** A
  shadow step alone is not a hover; on the dark grounds `--shadow-2` barely
  moves. A row gains the `--row-hover` wash and a tile the slightly firmer
  `--tile-face-hover`; a text toggle gains the
  `--btn-face` wash; the accent never goes on a hovered label. The theme sweep's
  `hover` channel holds the face step to 1.15 (`.btn`'s own hover bar) and the
  hovered label and edge to their usual floors on all 20.
- **Secondary text is `--text-meta`, not `--text-dim`.** Ages, counts and tag
  words in a row are 10.5–11.5px and answer to 4.5:1; `--text-dim` misses that
  on solar, sepia, nord and bloom. `--text-dim` stays for what it was tuned for.
- **A select in a toolbar is `.btn-select`** (`ui.css`): a native `<select>` drawn
  as a resting `.btn-sm`, with its chevron from `<AppIcon>`. Settings and the
  status bar keep their own selects; a second toolbar select uses this class.
- **Controls and glyphs use the predefined size scale — never a bespoke box.**
  `--control-h` (30px), `--control-h-sm` (26px) and `--chip-h` (20px) in
  `tokens.css` are the only heights a button, icon button or key chip may take,
  and `ui.css` already ships `.btn`, `.btn-sm`, `.btn-icon` and `.ql-kbd` for
  them. Never let a control's height fall out of padding + font-size: that is how
  the Esc chip drifted to 19px beside a 26px button, and it silently re-breaks on
  any type change. Reach for the existing class before writing CSS — three
  separate bespoke copies of `.btn-icon` had accumulated before anyone noticed. A
  class two components need lives in `ui.css`; a scoped copy in the second one
  will drift.
- **Depth is a surface-role contract, not per-theme greys** — this is what keeps
  a theme from going flat (the light theme twice did). Four roles, recessed →
  raised: `--bg-canvas` (app ground) · `--bg`/`--bg-panel` (base surface / chrome)
  · `--bg-elevated` (raised band) · `--bg-raised` (a card that FLOATS on the
  canvas and casts a `--shadow-1/2/3`). A card reads the _role_, never a raw
  colour, so the same markup floats on every theme; the light theme opts into the
  floating-canvas inversion (tinted ground, white cards) purely by redefining
  `--bg-canvas`/`--bg-raised` under `:root[data-theme='light']`. Elevation is the
  `--shadow-*` scale in tokens.css (tinted per theme by `--shadow-rgb`) — reach
  for a level, don't hand-roll an `rgba()` drop. `npm run check:themes`
  (scripts/check-theme-depth.mjs) fails the build if any theme's text, surfaces,
  border or resting control face lose contrast — the floors are a ratchet, never
  lowered to green a run.
- **Alignment.** Any full-width horizontal strip (toolbar, section header,
  dialog header) is a _band_: it carries `.band` and vertically
  centres its content with flexbox. Never fake vertical alignment with top
  padding — it drifts the instant a font size or line-height changes (that is
  what twice broke the sidebar/file-input alignment). Bands that sit at the
  same vertical position across the sidebar/main divider share a height so
  their content lines up by construction. Every sidebar section header adds
  `.band-row` (`--band-row`); the snippet document head adds `.head-band`
  (`--head-band`, the sidebar's search band less the tab strip), so that line
  runs straight across the divider. That head is part of the document: `--bg`
  with no rule, a `--font-md` title over its tags, both flush left. A tag there
  is the sidebar's dot and word (`.tag-word`), three then a plain +N, the same
  rule as a row (`TAGS_BEFORE_MORE`). A comparison has no band of its own: each
  pane names its side in a label at its top right (`PaneLabels`), a zero-height
  strip placed before the viewer's body so it sits under any band the viewer
  draws. A grid gives the strip its own row, because its top right is a column
  letter. Controls sharing a
  band row must be equal-height flex-centred boxes.
- **Icons are SVG, never Unicode glyphs.** A symbol like ◈ / ⧉ / 🔒 tofus into a
  `[]` box on any font that lacks it, which kept happening. Every icon comes
  from `<AppIcon name="…" />` (`src/Shared/Ui/Icons/AppIcon.vue`), whose geometry lives
  in `src/Shared/Ui/Icons/` (Feather/Lucide-style 24×24, sizes to 1em, inherits
  `currentColor`). Add a new icon by adding an entry to the group file it belongs
  to there (`icons.ts` merges them into `ICONS`) — never reach for a glyph
  character. Text
  glyphs used as _prose_ (⌘ in a shortcut label, ↔ in a diff name, the − on the
  deletions count) stay text; only standalone/interactive icons are SVG.
- Every modal is a `DialogShell` (backdrop, header, `#actions` slot, Escape,
  focus trap). Its panel is DialogShell's, so a dialog sizes itself with the
  `width` prop — scoped CSS cannot reach into a child. `:should-close-on-escape="false"`
  for dialogs holding unsaved input. A new tool is an entry in the registry
  (`src/Modules/TextTools/Domain/ToolRegistry/tools.ts`), a `Tool*.vue` panel, and a case in `TextToolDialog` /
  `QuickLookConvert` — never another dialog component. Every tool is a panel:
  there is no text-buffer/validate path left to fall back on.
- **A dialog is a sheet whose body scrolls, never the dialog** (#144, Q8). The
  panel is `--bg-raised` with no edge (`--dialog-edge` is the keyline on
  contrast, beacon and volcano). The header and the `#actions` row stay put and
  only `.dialog-body` scrolls; a form that keeps its `.dialog-actions` inside
  itself, so Enter submits, has them stick to the bottom of the body. Every tool
  opens at the one shared size (`TOOL_DIALOG_SIZE`, resized for all of them at
  once). A field is quiet: `--field-face` with a `--field-edge` border, which is
  transparent except on the keyline themes, and the accent on focus. A tool
  panel that styles its own input does the same, never `var(--border)`.
- Objects that cross a boundary (props, composable returns) get a typedef in
  `src/renderer/src/types.js` and a JSDoc annotation; a prop typed `Object`
  documents nothing, so pair it with a `shaped(...)` validator from
  `utils/props.js`.
- **Never re-sell the offline guarantee in the UI.** It is stated in the README
  and `docs/security.md`; repeating "stored encrypted on this machine only",
  "stays on this machine", "goes nowhere", "encrypted on save" or a padlock chip
  in every dialog, toast and footer does not make it truer — it reads as
  protesting too much, and it crowds out the thing the control actually does.
  UI copy states the **user-visible fact** ("Deletes itself automatically — 24
  hours is the maximum"), never the security posture behind it. The one
  exception is where encryption is the user's decision in that moment and they
  need to know the consequence — a passphrase they must not lose, or
  AES-256-CBC being unauthenticated. Those explain a choice; the rest was
  decoration.
- **Labels follow one vocabulary.** The same act has the same name in a menu, on
  its button and in its shortcut hint.
  - **Casing:** menu items are Title Case (small words lower); every other
    label, tooltip, placeholder and dialog title is sentence case.
  - **Verbs:** Save keeps something in the library. Export writes a file to
    disk. Share hands something to another person (a diff, your public key).
    Import brings in a file you pick; Add puts in one item by hand. Delete
    destroys a saved item; Remove takes something out of a list or field;
    Close ends a tab or dialog; Discard drops unsaved edits; Clear empties an
    input, search or filter.
  - **Placeholders** for a body of text read "Paste or type <thing>…", plus
    ", or drop a file" where a drop works. A single-value field names what it
    wants.
  - **Ellipsis** only when more input follows (a dialog or a picker).
  - **Menus** group by job (Import ▸, Export ▸, Copy ▸, Display ▸, Zoom ▸, the
    Tools panel's groups); a shortcut never needs its submenu opened.
    `tests/menuMap.fixture.ts` holds both menus, native and in-app, to one map.

  `npm run check:i18n` fails on a `menu.*` label that is not Title Case and on
  wording the guide retired (`scripts/lib/labelRules.mjs`).

- **User-facing text lives in the catalogue, never in source.**
  `src/Shared/I18n/en.json` is the single source, read by vue-i18n in the
  renderer and `@intlify/core` in main — so a menu label and the button that
  mirrors it cannot drift. Three rules decide where a string goes:
  - **`utils/` exports key IDs and never calls `t()`.** It is pure (no Vue), and
    a string resolved at module load would freeze whatever locale the app
    started in. Components, stores, composables and slices translate; `utils/`
    hands them a `*Key`. The same trap catches a module-level `const X = t(…)`
    or a key table with translated values — both bake the startup language in,
    and both have shipped here already.
  - **A sentence with inline markup is ONE message, rendered by `<i18n-t>`**
    with each markup run as a named slot. Splitting it into
    `t('press') + <strong>→</strong> + " to browse…"` cannot be translated:
    word order around the markup differs by language.
  - **Syntax examples are not copy.** The Jira/Markdown toolbars carry a
    translatable `labelKey` and an untouched `syntax`. `[text|url]` parses as a
    two-form PLURAL in vue-i18n and `{code}` as interpolation, so grammar must
    never enter the catalogue.

  `npm run check:i18n` fails the build on a key with no catalogue entry, on a
  catalogue entry with no call site, and on a stale `en-XA.json`.
  `npm run check:rawtext` fails it on a hardcoded string in a template — the
  count is held at **0**. `en-XA` is the generated pseudolocale — accented, bracketed
  and ~40% longer — and it is what makes an un-extracted string and a clipping
  container visible in `e2e/locale.spec.mjs`. Regenerate with
  `node scripts/pseudolocale.mjs` after editing `en.json`.

- **Prose comments are forbidden.** Code must explain itself through names and
  structure. A comment is allowed _only_ when the code's intent is genuinely
  ambiguous and cannot be made clear by better naming or refactoring — e.g. a
  non-obvious security invariant, a subtle gotcha, or a "why not the obvious
  thing" note. When one is truly warranted, keep it to a single terse line.
  Never narrate what the next line does, never restate the code in English, and
  never leave block/"wall" comments. When in doubt, delete the comment.
- **Sweep comments when a feature settles.** Comments written to reason through
  an in-progress implementation must not survive into the committed code. After
  finishing or changing a feature — and before committing — re-read every comment
  you touched and delete or shrink the ones the final code made redundant. A
  comment that described an earlier approach, restates the now-obvious, or that a
  rename would erase is stale by definition; only the genuinely-warranted terse
  "why" lines from the rule above stay.
- New file formats go through the adapter registry
  (`src/renderer/src/adapters/`) returning a `{ kind, ... }` comparable —
  never special-case a format inside `DiffViewer`.
- Keyboard shortcuts: add to BOTH the hidden application menu
  (`src/App/MainProcess/AppMenu/installMenu.ts`) and the custom `MenuBar.vue`, use `CmdOrCtrl` in
  accelerators and the `MOD` constant (`keys.js`) in labels.

## Testing rules

- Coverage has a floor (`vitest.config.mjs`: 93% statements / 86% branches /
  92% functions / 95% lines over the main-process cores, stores, feature slices,
  utils and adapters) and `npm run check` enforces it. It is a ratchet: raise it as
  coverage rises, never lower it to make a red run green. Electron glue and
  `.vue` files are deliberately outside the measured set — they are verified
  in the Docker env.
- **A fallback no input reaches is restructured, never excused.** `.at(-1) ?? ''`,
  `codePointAt(0) ?? 0` and `bytes[i] ?? 0` leave a branch arm no test can take,
  and there is no `v8 ignore`. Change the code until the type proves presence:
  iterate instead of indexing, slice by `lastIndexOf` instead of picking from a
  `split` (`fileNameOf` in `Shared/Kernel`), read `charCodeAt` from a string
  known to be bytes, end a `v-else-if` chain over a closed union with `v-else`,
  or return early from a guard that a test does reach.
- Vitest, jsdom environment (`tests/setup.ts` provides localStorage — Node's
  built-in one is broken in workers). The tree under `tests/` mirrors `src/`:
  `tests/main/`, `tests/renderer/{stores,utils,adapters,composables}/`. A new
  test goes in the directory matching its subject's source path. Fixtures live
  in `tests/data/`.
- **Interaction bugs split two ways, and each has a home — this is how the
  recurring UI regressions get caught.** _Event logic_ (does a backdrop click
  close only when the press began on the backdrop? does Space commit a tag?
  does Escape leave the snippet editor open?) is pulled OUT of the `.vue` file
  into a `composables/` unit and unit-tested there — never left inline where
  nothing exercises it. The Mermaid-viewer resize-closes bug became
  `useBackdropClose` + `useBackdropClose.test.ts` (now in `src/Shared/Ui/`);
  follow that pattern for any
  new event guard. _Layout_ (alignment, sizing, overlap) can't be asserted in
  jsdom — verify it in the Docker env with screenshots, and encode the
  invariant as a shared class/token (see the band system) so it can't drift.
- Every behavior change in `src/Modules/Sharing`, `src/Modules/Vault`, the
  Pinia stores, or the adapters needs a test in the same change. Crypto
  code additionally needs negative tests (tamper, wrong key, expiry).
- Keep pure logic out of Electron-importing files so it stays unit-testable:
  `share.js`/`index.js` are thin glue; the Sharing and Vault modules are the
  testable cores. Follow that split for new main-process logic.
- UI-level changes are verified in the Docker test env (screenshots via
  `xdotool`/`scrot` inside the container; keyboard via `xdotool`, not the
  noVNC page — see `docker/README.md`).
- **End-to-end** tests live in `e2e/` (Playwright driving the app's OWN
  Electron via `_electron` — no bundled browser, no network). `make e2e`
  builds then runs them INSIDE the up container (they need a virtual display, so
  they can't use the one-off `make check`/`test` container). Each test launches
  its own Electron against a throwaway `--user-data-dir`, so runs never touch the
  developer's real data and never fight the single-instance lock. Reach for E2E
  for a flow only a real launch exercises (preload/IPC round-trips, persistence
  across relaunch, OS-clipboard writes) — the kind of bug jsdom can't see. E2E
  is trusted-click, so `navigator.clipboard` writes there hit the deny-all
  permission handler and fail: clipboard writes go through `window.api.copyText`
  (main process, `src/Modules/Clipboard`), never `navigator.clipboard`.
- **Playwright pins `prefers-color-scheme` to light**, so the default System
  theme shows Light in every spec, even on a dark Mac. A spec about the OS theme
  launches with `launchApp(dir, { colorScheme: 'no-override' })` and sets
  `nativeTheme.themeSource` (`e2e/system-theme.spec.mjs`).
- **E2E runs in parallel, and `--user-data-dir` is only half of what isolates a
  run.** Files are distributed across `E2E_WORKERS` workers (`DEFAULT_WORKERS`
  in `e2e/workerEnv.mjs` is the only place the number is written — the display
  pool reads the same constant). Parallel by FILE, so the order inside a spec is
  kept: the relaunch specs depend on it. Three globals a launched app reaches sit
  OUTSIDE userData, and `e2e/workerEnv.mjs` scopes each to what it belongs to:
  - `TMPDIR` and `HOME` are per **profile**, created inside the userData dir.
    The Clipboard module's launch sweep deletes every `diffbro-clipboard-*` dir in the temp dir on
    launch — by design — so a shared one has tests deleting each other's staged
    files. Per-profile rather than per-worker for two reasons: a relaunch of the
    same profile must still find what it staged (`copy-as-file` proves the
    launch sweep exactly that way), and the fixture's `rmSync` then takes the
    scratch with it instead of leaving dirs to accumulate and leak between the
    tests a worker goes on to run.
  - `DISPLAY` is per **worker**, because the X11 clipboard is one per display
    and 22 specs read it back. X11 only: on macOS/Windows it is not set, and a
    second worker there THROWS rather than quietly sharing the system clipboard.

  They are set in `launchApp`, NOT in the `app` fixture, because the persistence
  specs call `launchApp` directly. A worker whose display is missing THROWS
  rather than falling back to the ambient one: falling back is silent, and a
  spec that reads a neighbour's clipboard asserts against it.
  `scripts/e2e-displays.sh` starts them (the entrypoint, `make e2e` and CI all
  call it). **Anything new that reaches a shared OS resource — a fixed temp
  path, a lock, a well-known port — has to be added to that list.**

- **Docker renders in CI's fonts.** The ubuntu runner falls back to DejaVu
  Sans; a bare Debian image falls back to Nimbus Sans, which is narrower, so a
  layout that only just fits passed locally and failed in CI (#148: five specs
  at once after the type grew half a pixel). `docker/fonts/dejavu` is mounted
  into the container's font path, and Debian's fontconfig then prefers it, so
  both measure the same text. Never remove the mount to make a spec pass.
- **A failing E2E keeps its trace.** Playwright clears `test-results/` at the
  START of a run, so a failure's trace is destroyed by the next run — which is
  how three sightings of the same intermittent were lost with nothing to show
  for them. `make e2e` copies the artifacts to a timestamped `e2e-failures/`
  folder before that can happen; open one with
  `npx playwright show-trace e2e-failures/<stamp>/<test>/trace.zip`. Never
  delete `test-results/` while chasing an intermittent.
- **`npm run check` runs on Windows in CI, not only at release.** `ci.yml`'s
  check job is a matrix over `ubuntu-latest` and `windows-latest`, because the
  release build used to be the only place it ran on Windows and v0.4.10 met
  three Windows-only failures one tag at a time: a deprecation the install
  allowlist did not cover, a CRLF checkout that made a generated file compare as
  stale, and `npx` — a `.cmd` there, which `execFileSync` cannot spawn. None of
  them could fail a PR. When something is platform-shaped, prefer a form that
  works everywhere over one guarded by `process.platform`: spawn `process.execPath`
  against a package's own `bin`, compare generated text line-ending agnostically.
  E2E stays Linux-only (it needs Xvfb), so a Windows INTERACTION bug still has to
  be found by hand. Windows runs every guard and test (`check:static`, `npm test`,
  the build) without coverage instrumentation: coverage is a measurement, not a
  test, and its floors are enforced on ubuntu. A separate `packaged` job builds
  the real exe and runs both smokes in parallel.

- **macOS-only E2E runs on the Mac, not in Docker.** Some window-lifecycle bugs
  cannot exist on Linux — closing the last window quits the app there
  (`window-all-closed`), so the "app alive with no main window" state is
  unreachable. Those specs guard themselves with
  `test.skip(process.platform !== 'darwin', …)` so `make e2e` stays green, and
  are run natively instead:
  `env -u ELECTRON_RUN_AS_NODE npx playwright test e2e/<spec>` after
  `npm run build`. **The `env -u` is not optional** — the agent shell exports
  `ELECTRON_RUN_AS_NODE=1`, which silently runs Electron as plain Node;
  the tell is `electron --version` printing a Node version and Playwright
  failing with `Process failed to launch!`. `e2e/quick-look-window-recovery.spec.mjs`
  is the worked example: it closes the main window, summons the launcher through
  the View ▸ Quick Look-up menu item (with no window there is no renderer to call
  `window.api`), then emits `activate` the way a Dock click does. A skipped spec
  proves nothing, so verify a macOS-gated test red→green by hand:
  `git stash push -- src/App/MainProcess/ && npm run build`, run it, restore.

## Workflow

- Temp/test artifacts (generated key files, `.diffbro` files) must be
  cleaned up from `tests/data/` after verification; only `config-v1.json`,
  `config-v2.json` and `golden/` belong there. `golden/` holds files a
  released version wrote (a vault key, sealed entries, an inbox proposal,
  derived keys) that must keep opening, byte for byte as they are. A test
  copies one before anything that could write to it, and a golden file is
  never regenerated to make a test pass.
- **Node 22.18+** (`.nvmrc`, `engines`, `node:22-bookworm-slim`, CI's
  `node-version: 22` — keep all four in step). On an older major `npm install`
  warns `EBADENGINE` for the app and for `@electron/rebuild` / `node-abi`,
  which genuinely require it. Fix the local Node (`nvm use`); never widen
  `engines` to silence it. 22.18 is the floor because `eslint.config.mjs`
  imports the in-repo plugin as TypeScript, which Node strips natively from
  that release on.
- Four deprecation warnings on install are transitive DEV-only dependencies whose
  own packages are already at their latest, and nothing we import reaches them. `inflight`, `rimraf@2` and
  `glob@7` come from `electron-builder`; `glob@10` from
  `@intlify/eslint-plugin-vue-i18n`. They are upstream's to fix: do NOT add
  `overrides` to force newer versions into someone else's tool, which risks the
  installer builds (or the lint rules) for no security gain. Each is signed off
  by name in `scripts/lib/installWarnings.mjs`. That list is a RATCHET in both
  directions, like the size and cycle baselines: a new deprecation fails, and so
  does an acknowledgement whose package has left the tree — three (`npmlog`,
  `gauge`, `are-we-there-yet`) had already outlived theirs before the check
  existed, which is how an allowlist becomes permanent permission.
- After dependency changes, the Docker env needs `make rebuild`
  (volume-shadowed `node_modules`). Prefer `make install` for adding or
  updating dependencies — it writes `package-lock.json` with the
  container's npm, which is pinned to the same major as the host's
  (npm 11). npm majors disagree about optional/platform packages in the
  lock, and a lock written by one fails `npm ci` under the other; keep
  host npm and the Dockerfile's `npm install -g npm@11` in step.
- **Install scripts are gated** (npm 11): a package may only run one if it is
  listed in `allowScripts` in `package.json`. The approved six are all build
  toolchain (`electron`, `esbuild`, `fsevents`, `electron-winstaller`,
  `vue-demi`) — nothing that ships in the app. A new dependency that wants an
  install script is part of the network audit above: read what the script does,
  then `npm install-scripts approve <pkg>`. Every entry is **version-pinned**
  (`esbuild@0.25.12`, not `esbuild`) so a later version has to be re-reviewed
  rather than inheriting the approval. Pinning needs a `resolved` URL in BOTH
  `package-lock.json` and the hidden `node_modules/.package-lock.json` — npm
  reads the latter; if approve warns "approved by name (all versions)", run
  `npm install` to refresh the hidden lock and approve again. Never
  blanket-disable the gate (`--ignore-scripts=false` globally, or deleting the
  field) — it is the one check that stands between a compromised transitive
  package and arbitrary code on the build machine.
- `@emnapi/core` / `@emnapi/runtime` are pinned in devDependencies only to
  work around npm dropping them from the lock (they are transitive
  optionals of vitest's wasm toolchain) — do not remove them just because
  nothing imports them.
- Playwright drives the app's own Electron, never a bundled browser, so its
  ~400 MB browser download is skipped via `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`
  (set in `docker/Dockerfile` before `npm ci`, and pass it when adding/updating
  deps). Never run `playwright install` — it would pull Chromium/Firefox/WebKit
  the suite doesn't use.
- Update `README.md` when architecture or feature status changes.
