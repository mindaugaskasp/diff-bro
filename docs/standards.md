# Engineering standards

The rules this repo runs on. Most are enforced by `npm run check` — the type
checker, ESLint with the in-repo naming plugin, the import-boundary check, the
style-token and theme-depth guards and the coverage floor — so a change that
breaks one fails the build instead of waiting for review. The rest are written
down because they were learned the expensive way.

DiffBro is an offline-only desktop diff viewer: Electron + electron-vite +
Vue 3 + Pinia + Monaco, written in strict TypeScript. `src/` and `tests/` hold
no JavaScript, and neither do `scripts/` or the e2e specs in `tests/e2e/` (#298).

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
gets an **e2e** test (`tests/e2e/`), driven the way a user hits it. When the defect is
a rendered property (colour, position, clipping, focus), assert the measurable
thing — a bounding box, a computed style, a contrast ratio — not a screenshot.

To prove an existing test really catches its bug, revert the fix, run it, see it
fail, restore the fix. That check is cheap and it is the only thing separating a
regression test from decoration.

## Commands

- `npm run dev` — run natively, in its own `diffbro-dev` profile beside the
  installed app's, seeded with `make local-seed`'s library on first use
  (`DIFFBRO_DEV_NO_SEED=1` skips it; delete the folder to start again). `make test-env` / `npm run docker:up` — full
  app in Docker with noVNC at http://localhost:6080/vnc.html (loopback only).
- `npm run check` — `check:static`, then `test:coverage`, then `build`.
  **Run it before declaring any task done.** `check:static` runs, in order:
  - `lint:fast` — oxlint on TypeScript;
  - `lint` — ESLint over the repo, with the `diffbro` plugin in `eslint-rules/`;
  - `typecheck` — `vue-tsc -b` over every tsconfig project;
  - `check:guards`, the script guards, which Windows CI runs on its own:
  - `check:styles` / `check:themes` — the style-token and theme-depth guards;
  - `check:architecture` — dependency-cruiser: the import rules below, and no
    cycle or orphan;
  - `check:unused` — knip: no unused file, export or dependency;
  - `check:mirror` — every class under `src/` has a test at the mirrored path,
    and every folder under `tests/e2e/` but `Support/` names a folder in `src/`;
  - `check:case` — no two tracked paths that differ only in letter case;
  - `check:folders` — no folder under `src/` holds more than 40 files
    directly, and an `App/*` root holds only its signed-off files;
  - `check:interfaces` — an exported interface two or more files import has a
    file named after it, and none is exported beside a class;
  - `check:i18n` / `check:rawtext` — the catalogue and the raw-text guard.
- `.githooks/pre-commit` runs oxlint, ESLint and Prettier `--check` on staged
  files; `.githooks/pre-push` runs `vue-tsc -b`, the architecture and unused-code
  checks and the unit tests, unless every commit being pushed has the tree a
  passing `npm run check` stamped (`scripts/markChecked.ts`, read in
  `scripts/hooks/prePush.ts`): a later edit, an uncommitted file or another
  commit misses the stamp and the steps run. `npm install` points git at them.
  They find Node through nvm when `PATH` has none, and refuse rather than skip.
- `npm test` / `npm run test:coverage` / any `check:*` above /
  `npm run format` — individually. `npm run mutate -- <glob>` runs StrykerJS on
  one module by hand; it is never part of `check`.
- `npm run build` — bundles to `build/` (NOT electron-builder's default;
  `buildResources` is `resources/`). Installers: `build:win` / `build:mac`.

## Hard security rules (non-negotiable)

1. **Offline guarantee.** The app never makes network requests. Never weaken
   the session-level kill switch and the deny-all permission handler
   (`installNetworkKillSwitch.ts`), `sandbox: true` and `contextIsolation`
   (`hardenedPreferences.ts`), the `will-navigate` block (`denyNavigation.ts`),
   all three in `src/App/MainProcess/Security/`, or the CSP in each page's
   `<meta>` (`src/App/RendererProcess/index.html` and `quicklook.html`). No
   telemetry, no auto-update, no CDN assets — ever. The same kill switch turns
   off every session's spellchecker, with no languages and a download URL off
   the network, because Chromium fetches its dictionaries from the browser
   process where `webRequest` never sees them (`tests/e2e/App/Security/offlineLaunch.spec.ts`).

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
   once Monaco's own pin is past the advisory. 0.58 (re-audited 2026-12-15) pins
   `dompurify@3.4.17`, still inside a high advisory (`<=3.4.18`), so the entry
   stays, floored at `^3.5.0`. 0.58 also depends on `@vscode/diff`, whose wasm
   loader fetches its `.wasm` beside itself; Monaco's ESM imports its own
   TypeScript-only copy instead (`esm/external/@vscode/diff`), which has no
   `fetch` and no wasm. Its network primitives count the same as 0.57's.
   `dompurify` is also a direct dependency since 2026-12-16, the copy Mermaid
   and Monaco already ship (`^3.5.1`, nothing added to the bundle): the
   diagram desk sanitises every Mermaid drawing with it before
   `MermaidDiagram.vue`, the one file ESLint lets parse markup, adopts it.

   **Electron 45.8.2, audited 2026-12-22** (from 42.11.18). The lockfile
   changed in the `electron` entry alone: its dependencies (`@electron/get` 5,
   `@electron-internal/extract-zip`, `@types/node`) were already 42's, both are
   install-time only and neither is in `build/`, and no `hasInstallScript`
   entry was added. `tests/e2e/App/Security/` passes on it, the offline launch
   among them. What the three majors changed here:
   - `clipboard` is the W3C API (44): every read and write is a promise, so
     the ports that reach it are async, and all of it goes through
     `src/App/MainProcess/Clipboard/systemClipboard.ts` or a plain
     `readText`/`writeText`.
   - The synchronous `safeStorage` calls are deprecated (45, removed in 46)
     and are kept: the keychain ports wrap and unwrap exactly as on 42.
     `eslint.config.ts` switches `no-deprecated` off for the three files that
     call them. **46 needs the async API** (`isAsyncEncryptionAvailable`,
     `encryptStringAsync`, `decryptStringAsync`) through async ports, here and
     in `scripts/lib/seed/`, and that migration needs a verified read of
     profiles written by earlier versions on macOS, Windows and a Linux
     keyring. Two things measured on 45 in the container to start it from:
     under Linux's `basic_text` the synchronous calls answer unavailable and
     `encryptString` throws, and the async calls answer available with no
     secret service at all, wrapping under Chromium's built-in key (a `v10`
     tag).
   - `setVisualZoomLevelLimits` rejects before the page has a frame (45), so
     the main window pins it on `dom-ready`.
   - macOS 13 is the minimum (44); the Homebrew cask says `:ventura`.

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
   used (`stryker.config.ts` names its reporters); and every run opens a TCP
   log server with no bind address for as long as it lasts. Dev-only, run by
   hand per module, never in `npm run check`.

   **Three of the advisories are in the shipped tree, not in dev tooling**
   (`npm audit --omit=dev`, read 2026-12-22). All three arrive through
   `mermaid`, and none is overridden:

   | package             | advisory                                                                                                    | reachable in the app                                                                                                                                                                                                                                                                                                                                              |
   | ------------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `es-toolkit` 1.53.0 | high, GHSA-mc5p-3gj7-h877: `compat`'s `template` compiles its options into source                           | No. Mermaid is its only dependent, and its `dist` imports `clone`, `isEmpty`, `memoize` and `merge` from `es-toolkit/compat` and nothing else (`grep -rhoE "from ['\"]es-toolkit[^'\"]*['\"]" node_modules/mermaid/dist`). `template` is never bundled into a path that runs. Fixed in 1.53.1, inside Mermaid's own range: it goes with the next lockfile update. |
   | `katex` 0.16.x      | low, GHSA-238p-pmpm-9mq7: a prototype that is already polluted lets input past KaTeX's `trust` restrictions | Yes, narrowly. Mermaid loads KaTeX when a diagram's label holds `$$` maths. The advisory needs a pollution that already happened, and what it then allows is markup the diagram desk's DOMPurify pass, the navigation block and the kill switch each stop on their own.                                                                                           |
   | `mermaid` 11.x      | low: only because it depends on that `katex`                                                                | As above. The fix is Mermaid 13, a major, which waits for its own network audit.                                                                                                                                                                                                                                                                                  |

   Re-read this table whenever `mermaid` moves: a new import of
   `es-toolkit/compat` is what would make the first row a real finding.

3. **Renderer never touches Node or Electron.** All fs, dialog, and crypto
   work lives in the main process behind small, validated IPC channels.
   The renderer talks only to `window.api`, which `src/App/WindowApi` builds
   from the modules' contracts. Three gates hold it, and none may be disabled:
   ESLint's `no-restricted-imports` over `src/App/RendererProcess/`,
   `src/Modules/*/Renderer/`, `src/Modules/*/renderer.ts` and `src/Shared/Ui/`;
   dependency-cruiser's `Renderer-imports` rule; and `tsconfig.renderer.json`,
   which has no Node types, so a renderer file importing `node:fs` does not
   compile.
4. **Keys never cross the IPC boundary.** Vault crypto goes through
   `vault:encrypt`/`vault:decrypt`; identity private keys stay behind
   `safeStorage` in userData. Never add an IPC channel that returns key
   material to the renderer. Key bytes are the branded `KeyMaterial` type
   (`src/Shared/Kernel/KeyMaterial.ts`), which no Zod schema can produce, and
   `diffbro/no-key-material-in-contract` fails a `Contract/` file that names
   it.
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
   fingerprints before use. Keep it that way for any new import surface. Every
   IPC request is parsed by its channel's Zod schema in main before its handler
   runs.
7. **Leaving the sandbox is fenced in main.** `shell.openExternal` has exactly
   three callers, all of which confirm with the user first. No module imports
   Electron, so the raw call is written in two files under
   `src/App/MainProcess/`, and the module callers receive it as a port:
   - **Report an Issue** — `AppMenu/reportIssue.ts`. `buildIssueUrl.ts` owns the
     origin and path; the renderer may pass an error message for the prefilled
     title, never a URL, and that message is anonymised, capped and
     `URLSearchParams`-encoded so it cannot add a parameter or a fragment.
   - **Links** — `src/Modules/Links` validates a renderer-supplied URL in the
     MAIN process (`openConfirmed.ts`): Claude links against the strict
     claude.ai allowlist (`isClaudeUrl.ts`), a URL snippet's link against an
     http(s)-only scheme check (`isSafeExternalUrl.ts`). The scheme check is the
     fence: openExternal will otherwise open a local file, run a script handler,
     or launch another application. The confirmation shows, and openExternal
     receives, the parser's `href`, host in punycode, never the raw string. It reaches `openExternal` through the port
     `Links/linkPortsOf.ts` takes from the mail lender.
   - **The mail hand-off** — `Mail/mailLent.ts` lends the call to
     `src/Modules/Mail` (`MailHandoffService`). The `mailto:` is BUILT in main
     from validated parts (`buildMailto`, addresses resolved from the trust
     store, never from the renderer) and checked on the way out by
     `isSafeMailtoUrl` (`src/App/MainProcess/Mail/`) — `mailto:` scheme only,
     and an `attach`/`attachment` parameter is REFUSED rather than ignored,
     because some clients once honoured it and it turns a mailto: into "read
     this local file and send it". The renderer supplies fingerprints and text;
     it never supplies a URL.

   Adding a fourth caller needs the same treatment. **URL snippets are
   local-only**: `bundleOf` leaves them out of an exported bundle and
   `restoredDrafts` drops them from an imported one (both in
   `src/Modules/Snippets/Renderer/SnippetFile/`), so a link can never arrive in
   a shared bundle and be opened with one click.

   Four sibling surfaces hand a PATH to the OS rather than a URL, and are
   fenced the same way. `shell.showItemInFolder` has three call sites —
   `mailLent.ts`, which reveals the sealed file it just wrote; `src/App/MainProcess/ErrorLog/revealLog.ts`
   (`log:reveal`, Show in folder in Settings ▸ Logs and Show log in folder in the error report,
   which also uses `shell.openPath`); and `src/App/MainProcess/Vault/vault.ts`, which
   lends it to the Vault module (`store:reveal`, Show in folder in the Snippets
   panel's menu and a saved diff's row menu). `shell.openPath` has one more at `vault.ts`
   (`datadir:reveal`, Show in folder in Settings ▸ Storage). In all of them the path is COMPUTED IN MAIN and the
   renderer names no file: `store:reveal` takes a store NAME, and
   `revealableStoreFile` (`src/Modules/Vault/Domain`)
   allows only `vault` and `snippets`, so a traversing or absolute name, or any
   other store, is refused before a path exists. `mailLent.ts` reveals the sealed file it just wrote — the path is the one main computed, never round-tripped through
   the renderer, and there is no handler that reveals an arbitrary one.
   **Copy as file** (`src/Modules/Clipboard`) stages bytes and puts the staged path on
   the clipboard; `clipboard:writeFile` takes **bytes and a display name, never a
   path**, so the renderer cannot name a file to stage, read one back, or learn
   the staging directory. Windows could not use Electron 43's `writeBuffer` at
   all: it was not additive (each call REPLACED the clipboard, so the descriptor
   pair `FileGroupDescriptorW` + `FileContents` could never coexist — verified,
   only the last format survived), and the predefined `CF_HDROP` has no name to
   register, so writing under that name minted a private format nothing outside
   the app could paste. The `FileGroupDescriptorW`/`FileContents` route was tried
   and shipped before this was understood; it does not work — do not restore it.
   Instead Windows shells out to `powershell.exe … SetFileDropList`
   (`windowsFileDropListCommand`), which writes the genuine `CF_HDROP` the shell
   reads. That subprocess is fenced like any other sandbox exit: the path is
   computed in MAIN and passed by ENV (`DIFFBRO_CLIP_PATH`), NEVER interpolated
   into the constant `-EncodedCommand` script, so no renderer-supplied string
   reaches a command line; it opens no socket. It fails closed under Constrained
   Language Mode (returns an error, never a half-written clipboard). Electron 44
   rebuilt `clipboard` on the W3C API, where `text/uri-list` maps to `CF_HDROP`;
   nobody has proven that on Windows, so the PowerShell route stays until
   someone does. The macOS and freedesktop flavours go in ONE `ClipboardItem`,
   each under `electron application/osclipboard;format="<native name>"`
   (`src/App/MainProcess/Clipboard/systemClipboard.ts`): one `write` commits
   every flavour together, and a second would replace the first. Read back on
   Linux, the clipboard holds both `text/uri-list` and
   `x-special/gnome-copied-files` (`tests/e2e/Modules/Clipboard/copyAsFile.spec.ts`);
   the macOS pair is proven only by running that spec on a Mac.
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

8. **No injection sinks.** `v-html`, `eval`, `new Function`, `innerHTML`,
   `outerHTML`, `insertAdjacentHTML` and an `innerHTML` binding are banned in
   `src/` (ESLint-enforced). User-influenced strings render only
   through Vue text interpolation. Zod builds object parsers with the
   `Function` constructor unless it runs jitless, so every schema is built from
   the `z` that `src/Shared/Kernel/z.ts` hands out after switching `jitless` on;
   ESLint fails a direct `zod` import anywhere else, and any `zod/compile`
   import.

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

|                | enforced by `npm run check`                                                                                                                                                                     | written convention, checked in review                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| **naming**     | `@typescript-eslint/naming-convention` (casing, `is`/`has`/… on booleans, `T` on type parameters) · the `diffbro/naming/*` rules (below) · the `vue/*-casing` rules · `unicorn/filename-case`   | whether a name says what the thing is — the rules catch the shape only           |
| **size**       | the size, complexity and class caps (below), on every `.ts` file under `src/`; `.vue` 250 / template 120 / script 100                                                                           | — length is the one thing lint expresses completely                              |
| **separation** | dependency-cruiser's import rules and its cycle and orphan checks (`check:architecture`) · `no-restricted-imports` for rules 1 and 3 · `check:folders` · `check:mirror` · the tsconfig projects | which pattern applies: port, adapter, `DialogShell`, tools registry, command row |

### Do not reinvent what a package already does

**If a well-maintained package already solves it, use the package** — hand-rolled
date maths, parsers, diff algorithms and schedulers are where the subtle bugs
live. The only grounds for writing it yourself are the security rules below, and
they are grounds often enough that this is a judgement, not a rubber stamp:

- **Rule 1 and 2 come first.** A dependency that makes a runtime network call,
  ships an install script, or drags a transitive tree you cannot audit is
  refused however good it is. Run the network audit and `npm audit` BEFORE
  writing any integration code, not after.
- **Weigh it against what it replaces.** Twelve production dependencies is the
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
changing something — without opening the function. Three rules; the
`diffbro/naming/*` rules named after each fail the build on its shape, and
review judges the words:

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
   (`no-bare-modifier`, `get-is-allowlisted`, `io-verb-is-async`)

2. **A boolean reads as a question**: `is`/`has`/`can`/`should`/`will`/`may`.
   `isSameRect(a, b)`, `hasSplitPanes(store)`, `canCompareDiagram`,
   `shouldOpenSemantic(store)`. A predicate named as a statement is the most
   common miss — it is why `same`, `finite` and `skipped` were renamed.
   (`predicate-reads-as-question`; a boolean variable, parameter or property
   takes the same prefixes through `naming-convention`, with `ok` the one
   exception, as `Result`'s discriminant)

3. **A function that MUTATES is an imperative verb and does not double as a
   getter**: `setTheme`, `markSaved`, `togglePin`, `dismissFormatHint`. A `set*`
   that also returns a computed value is doing two jobs; return `void` (or a
   plain ok/error result) and expose the value as its own reader. Pinia actions
   follow the same rule — the store's getters are the readers.
   (`mutator-returns-nothing`, `reader-does-not-mutate`)

### Names, files and classes

`eslint-rules/vocabulary.ts` is the one file the naming rules read; changing it
needs the maintainer's sign-off.

- **Casing.** PascalCase for every folder under `src/` and every file that
  exports a class, type or component; camelCase for a file that exports a
  function. A file is named after its one export (`filename-matches-export`),
  and a `.ts` file under `Modules/` has one runtime export (`single-export`).
  Classes, interfaces and type aliases are PascalCase, never `I*` or `*Impl`;
  a type parameter is `TEntry`, never a bare `T`; a Zod schema ends `Schema`, a
  channel ends `Channel`.
- **Banned words.** `data`, `info`, `obj`, `tmp`, `manager`, `helper`, `util`,
  `process`, `handle`, `do`, `execute`, `misc`, `common`, `base` and the rest of
  `BANNED_SEGMENTS` fail anywhere in an identifier or filename. `item`, `value`,
  `list` and `result` fail as a whole name or a leading segment only: `tabList`
  stands, `listTabs` does not. `Result`, `resultSchema` and `ResultSchema` are
  the written exceptions, and `value` as a member of `Result`.
- **Short names.** Three characters at least, except `i`, `j`, `x`, `y` and the
  idioms `id`, `ok`, `t`, `z`, `fs`, `a`, `b`. An unused parameter, and only an
  unused one, starts with `_`.
- **Role suffixes** (`naming/class-role-suffix`). A class ends in a suffix that
  belongs in its layer: `Service` (Application), `Policy`, `Parser`,
  `Formatter` (Domain), `Validator` (Domain, Contract), `Factory`, `Builder`
  (Domain, Application), `Repository`, `Gateway`, `Handler` (Infrastructure),
  `Adapter` (Infrastructure, Domain), `Command` (Renderer, Application),
  `Error` (Domain, Application, Infrastructure). A Domain class with no suffix
  is a value object, and its name must be a term in `docs/glossary.md`
  (`naming/domain-term-in-glossary`).
- **Where an interface lives** (`check:interfaces`, #332). Beside its one user,
  until a second file imports it; then it moves to a file named after it. A
  class file exports its class and nothing else, so a service's ports are a
  file of their own (`SessionPorts.ts` beside `LanSessionService.ts`). Private
  helpers stay above the class as functions: a static-only class is still
  banned. Left alone: a module's `index.ts` and `renderer.ts`, a component's
  script, and an interface whose own file name is taken in another case
  (`RowWindow` beside `rowWindow.ts`). `scripts/lib/interfaceBaseline.ts` holds
  the sixteen that have not moved; it only shrinks.
- **Class rules.** One class per file. `extends` only an `abstract` class or
  `Error`, one level deep. No static-only or empty class; a stateless function
  stays an exported function in a file named after it, and a stateless adapter
  is a class only behind the port it implements. `public`/`private` on every
  member, `readonly` unless reassigned, no public mutable field. In
  `Application/`, a constructor takes interfaces or Domain types, never an
  Infrastructure class, and `new` makes only Domain values and errors.
- **No `enum`** (a union of string literals or an `as const` object instead),
  no `any`, no `!`, no `@ts-ignore`; `@ts-expect-error` carries a reason of ten
  characters or more. No `as` cast outside the files `eslint-rules/castAllowlist.ts`
  lists, each with its reason. Every function states its return type.

### Size and shape

Every `.ts` file and every component's script is held to these, except that a
`.vue` file keeps its own length caps (see Coding standards). Tests take the compiler flags and
naming rules, but not the length and statement caps.

| gate                     | cap | rule                                   |
| ------------------------ | --- | -------------------------------------- |
| file lines               | 200 | `max-lines`                            |
| function or method lines | 30  | `max-lines-per-function`               |
| statements per function  | 15  | `max-statements`                       |
| parameters               | 3   | `@typescript-eslint/max-params`        |
| cyclomatic complexity    | 6   | `complexity` (it counts `??` and `?.`) |
| cognitive complexity     | 8   | `sonarjs/cognitive-complexity`         |
| nesting depth            | 2   | `max-depth`                            |
| nested callbacks         | 2   | `max-nested-callbacks`                 |
| class lines              | 150 | `diffbro/max-class-lines`              |
| public methods per class | 7   | `diffbro/max-public-methods`           |
| constructor dependencies | 4   | `diffbro/max-constructor-dependencies` |

Control flow stays flat: no `else` after a `return`, no `if` alone inside an
`else` or another `if`, the positive branch first, and no function whose whole
body is one `if` (`diffbro/prefer-guard-clause`). Past a cap, extract or return
early; raising a cap is not the fix.

### Ratchets

An entry permits what exists and nothing more; a stale entry fails; a number is
never raised.

- `scripts/lib/knownCycles.ts` holds the known import cycles, found by
  dependency-cruiser. A new cycle fails; a known cycle that **disappears** also
  fails, so removing one is proven rather than claimed. It is empty: keep it so.
- `scripts/lib/knipBaseline.ts` holds knip findings that predate it. It is
  empty too; `node scripts/checkUnused.ts --prune` only ever shortens it.
- `eslint-rules/castAllowlist.ts` may grow only with a written reason.
- `scripts/lib/interfaceBaseline.ts` holds the interfaces still out of place.
- `scripts/lib/installWarnings.ts` — see **Workflow**.
- Mutation testing is run by hand, per module (`npm run mutate`): a suite that
  guards a main-process core kills 80% of mutants, one that guards sealing or
  vault crypto 90%.

## How the source is put together

`src/` holds three folders, and the import rules between them are what stops
the grab bag re-forming (`diffStore` once reached 1509 lines, 54 state keys and
93 actions because there was nowhere else to put anything). dependency-cruiser
(`.dependency-cruiser.ts`) fails the build on any import below that the table
does not allow.

- **`src/Modules/<Name>/`** — one feature across every process: `Vault`,
  `Sharing`, `Comparison`, `LAN` and twenty more. A module has up to five layers
  and two surfaces.
- **`src/App/`** — the shell, and the only code that may import several
  modules. `MainProcess/` is Electron's main process, `WindowApi/` builds the
  `window.api` the preload exposes, `RendererProcess/` is the Vue app. Each is
  grouped into concern folders named after the module they serve (`Vault/`,
  `QuickLook/`) or a shell concern (`Boot/`, `Window/`, `Security/`), the same
  names in all three.
- **`src/Shared/`** — what modules share without naming each other: `Kernel/`
  (`Result`, `DomainError`, `KeyMaterial`, the jitless `z`, small pure
  helpers), `Ports/` (interfaces two modules need, such as `Persistence`),
  `Ipc/` (channels and their registration), `I18n/` (the catalogue) and `Ui/`
  (the design system: `DialogShell`, `AppIcon`, the global stylesheets, shared
  components and composables).

### A module's layers

| layer             | holds                                                        | may import                                                                                    |
| ----------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `Domain/`         | pure functions, value objects, policies; no I/O              | its own `Domain`, `Shared/Kernel`, Zod                                                        |
| `Contract/`       | Zod schemas, `defineChannel` channels, the typed client type | its `Domain`, `Shared/Kernel`, `Shared/Ipc`, Zod                                              |
| `Application/`    | services that drive the Domain through ports (main side)     | its `Domain`, `Contract`, `Application`, `Shared/Kernel`, `Shared/Ports`                      |
| `Infrastructure/` | gateways that implement ports, routes that answer channels   | its own layers but `Renderer`, `Shared` but `Ui`, `node:*`, and the npm packages named for it |
| `Renderer/`       | the store factory, components, composables, `Styles/`        | its `Domain`, `Contract`, `Renderer`, `Shared/Kernel`, `Ports`, `I18n`, `Ui`, `vue`, `pinia`  |

- `index.ts` is the main-side surface: the routes, start functions and port
  types `App/MainProcess` needs. `renderer.ts` is the renderer-side surface.
  They are the only barrels; everything else is imported by its own path.
- **A module never imports another module, not even its surface, and never
  imports `App`.** Anything two modules need is an interface in
  `src/Shared/Ports`, implemented by one, handed to the other by the shell.
- **No module imports Electron.** `App/MainProcess` lends what a module needs
  as ports (`Vault/vault.ts`, `Mail/mailLent.ts`, the `*PortsOf.ts` files), so
  every module is tested with in-memory fakes of its ports. The tsconfig
  projects hold the same split: a `Domain/` file that touches `document` or
  `process` does not compile.
- `Shared` imports no module and no `App`.
- `App/MainProcess` reaches a module only through its `index.ts`,
  `App/RendererProcess` only through its `renderer.ts`, and `App/WindowApi` only
  through its `Contract/` files.

### Channels and results

Every IPC channel is defined once, in its module's `Contract/`:

```ts
export const mailHandoffChannel = defineChannel({
  name: 'mail:handoff',
  method: 'mailHandoff',
  request: z.object({ recipientFps: z.array(z.string().max(256)).max(1000) /* … */ }),
  response: resultSchema(HandoffSchema, HandoffRefusalSchema)
})
```

- `defineChannel` (`src/Shared/Ipc`) is the only way to get a channel. A channel
  takes one request object. A string, array or byte field that carries what a
  file or another machine supplied gets a `.max()`; review holds that, no gate
  does. Of the 135 channels, 14 requests carry an uncapped `z.string()` (16
  fields) and 40 take `z.unknown()` fields the schema does not check at all
  (56 fields), so 52 leave a size to the handler. Counted 2026-12-22. A field
  that must stay `z.unknown()`, because what is no text is the handler's to
  answer, is still capped with a `.refine()` (`isTextWithin`, `isJsonWithin`
  in `Shared/Kernel`), and `MAX_REQUEST_TEXT_CHARS` is the most text one
  request carries.
- A request is answered only for the top frame of one of the app's own
  windows, on one of the app's own pages (`isOwnFrame`, in
  `src/App/MainProcess/Security/`). `startModules.ts` asks it for every
  channel before the schema reads the request, for the channels a window
  waits on and for the two one-way messages. A stranger is refused as a bad
  request is.
- Main answers it with `route(channel, answer)` in the module's
  `Infrastructure/`. `registerChannels` parses the request with the channel's
  schema before `answer` runs: a request that fails it is rejected with
  `bad-request`, a `DomainError` comes back as an error `Result`, and any other
  fault is reported in main and crosses only as `internal-error`.
  `syncRoute` and `registerSyncChannels` serve the few channels a window must
  read while it starts.
- A response is a `Result<TValue, TError>` — `{ ok: true, value }` or
  `{ ok: false, error }` — built with `resultSchema`, and
  `diffbro/result-at-boundary` fails a channel that answers anything else.
- `ipcMain` and `ipcRenderer` are touched in one adapter per process:
  `src/App/MainProcess/startModules.ts` and `src/App/WindowApi/index.ts`.
  `diffbro/channel-requires-schema` fails any other file that names them.
- The preload forwards and does not validate; main validates. `WindowApi`
  exposes every channel in `Channel/channels.ts` as a `window.api` method
  (`channelApi`), plus a `legacy*Api` adapter per module where the renderer
  still reads an older shape. It builds them from `Channel/channelNames.ts`,
  the same list by method and name alone, so the preload constructs no
  schema; a channel goes in both files, and
  `tests/App/WindowApi/Channel/channelNames.test.ts` fails when they differ.
- A module's renderer never names `window.api`. Its store or component is
  handed a typed client (`ChannelApi` over its own channels, such as
  `MailClient`) and any port it needs, by `App/RendererProcess`.

### The renderer shell

- A module's store is a thin `defineStore` made by the module's factory
  (`createEmailStore(ports)`), created once by `App/RendererProcess`
  (`Mail/useEmailStore.ts`) and passed to components as a prop. There is no
  `provide`/`inject`, and a component declares one prop per capability it uses.
- Anything a menu, shortcut, palette entry or tool tile can trigger is a
  command row in `src/App/RendererProcess/Command/` (`commandRegistry.ts`,
  grouped by area), **not** a new store action. Each row is handed the stores
  it needs. `tests/Characterisation/RendererShell/Commands.test.ts` fails if an
  action a menu, `TOOLS` or the palette names resolves to nothing.
- State that many modules raise and none owns — dialog visibility, the
  palette, the theme — is the shell's: `Window/useUiStore.ts` and
  `Settings/useSettingsStore.ts` in `src/App/RendererProcess/`. Persistence
  reaches a module through the `Persistence` port, which
  `RendererProcess/Persistence/persistence.ts` provides.

### Folders and tests

- A folder under `src/` holds at most 40 files directly (`check:folders`); past
  that it is grouped by concern. An `App/*` root holds only its entries and
  composition roots: `main.ts`, `composeMain.ts` and `startModules.ts`;
  `index.ts`, `composeWindowApi.ts` and `composePreload.ts`; the two pages,
  their entries and `App.vue`.
- Folders are PascalCase singular nouns, module names verbatim, plural only
  for a set of like things (`Styles/`, `Components/`). A concern folder may
  hold one file. No new `index.ts`: only module surfaces are barrels.
- `tests/` mirrors `src/`: the test for
  `src/Modules/Vault/Application/CipherService.ts` is
  `tests/Modules/Vault/Application/CipherService.test.ts`, and a class with no test at its
  mirrored path fails `check:mirror`. `tests/Characterisation/<Name>/` holds
  the frozen suites written against each module's boundary before it was
  converted.

Adding a module, a concern folder or a `Styles/` folder needs no build wiring:
the style and theme guards discover every `Styles/` folder under `src/` at any
depth (`scripts/lib/featureDirs.ts`), and coverage measures every `.ts` and
`.vue` file under `src/`. That discovery is deliberate — a hardcoded list is how
a directory move passes CI while silently removing enforcement.

## Coding standards

- Prettier (`.prettierrc.json`: no semicolons, single quotes, width 100)
  and ESLint (`eslint.config.ts`) are the style authority — run
  `npm run format` rather than hand-formatting, and never commit code that
  fails `npm run check`.
- Vue SFCs use `<script setup lang="ts">` with type-based `defineProps` and
  `defineEmits`, and keep their CSS in a file in the nearest `Styles/` folder,
  linked as `<style scoped src="./Styles/<Name>.css">`. Templates are checked
  with `strictTemplates`. A component is capped at **250 lines**, its template
  at 120 and its script at 100 (ESLint `max-lines` +
  `vue/max-lines-per-block`) — past that, split the markup into child
  components and move logic into a composable or the module's `Domain/`.
  Raising a cap is not the fix.
- Layering: a module's `Domain/` is pure (no Vue, no stores, no I/O) so it stays
  unit-testable, and a composable may use Vue and stores but never imports a
  component. Past three parameters, pass an object; `eslint-plugin-sonarjs`
  flags duplicated functions and cognitive load.
- A type that crosses a boundary — a prop, a composable's return, a channel's
  request — is a TypeScript type. In `Contract/` it is `z.infer` of its schema
  and never written twice (`diffbro/no-inferred-duplicate`).
- The design system lives in `src/Shared/Ui/GlobalStyles/`: `tokens.css` (colors + the
  radius/type/spacing/control-height scale) and `ui.css` (shared `.btn*`
  classes and the `.dialog*` layer). Buttons opt into `.btn` + a variant.
  `npm run check:styles` (scripts/checkStyleTokens.ts) fails the build on a
  hardcoded color, font-size or radius in any `Styles/` folder — add a token
  rather than a literal, or `/* token-exempt: reason */` when a literal is
  genuinely right. New UI must be checked in EVERY theme — see the
  design-proposal rule below, not just the two you happen to have open.
  **Motion is tokens too:** a `transition` or `animation` reads its duration
  from `--motion-*` and its curve from `--ease-*` (`linear` and `steps()`
  excepted) in every stylesheet but `tokens.css`, and the guard fails a
  literal. Reduced motion is ONE block in `base.css` that zeroes the
  durations, so a component never writes its own. What moves is opacity or
  transform; a background repainted every frame is what a wash used to cost.
  The one exception is the compact Quick Look card, whose height eases inside a
  still window because a native resize stutters (D1, D16 of the v0.24 spec).
  `make theme-sweep` (scripts/themeSweep.ts) is how a NEW surface is checked:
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
- **Type is one stack, seven sizes and three weights.** `-apple-system, 'Segoe UI',
system-ui, sans-serif`. Text is `--font-md` 13px, `--font-sm` 12px and
  `--font-xs` 11px. The other four each have one job: `--font-2xs` 9px is an
  uppercase micro label or a chip (a tool's box head, a key chip), never a
  sentence; `--font-lg` 14px is the page's base, a dialog's title and the glyph
  in an icon button; `--font-xl` 16px is a snippet's title; `--font-2xl` 20px is
  the launcher's search line and a dialog's ×. No stylesheet writes a pixel
  size, the global ones included. Weights are 600 for titles, headings and the primary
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
  (ui.css) is for a grid of destinations: the Tools panel and the tools pinned
  to Home, three to a row, above its pinned rows. A pinned diff or snippet is a row there, the one it
  is everywhere else, and is left out of Recent (#319, D8): a third of the
  sidebar cut every saved name. It has no face, edge or shadow at rest (#144,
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
- **Secondary text is `--text-meta`, not `--text-dim`.** Ages, counts, tag
  words and an uppercase box head are 9–12px and answer to 4.5:1; `--text-dim`
  misses that on solar, sepia, nord and bloom, and on ten themes on
  `--bg-elevated`. `--text-dim` stays for what it was tuned for: an icon, a
  resting glyph button, a label at 13px on the panel. `check:themes` holds
  `--text-meta` to 4.5 on the panel, `--bg-elevated` and `--field-face`.
- **Status text on a plain surface is an ink, never a fill colour.**
  `--danger-bg`, `--danger-border`, `--success-text`, `--warning-bg` and
  `--favorite` are fills, edges and glyph hues: as text they fall to 1.5–3:1 on
  the light grounds, and `--danger-text` is the ink ON a danger fill, about 1:1
  anywhere else. An error, a removal, a verdict or a cap reads
  `--danger-ink`, `--success-ink` or `--warning-ink` (the token mixed toward
  `--text`), a star `--pin-ink`, and a value in a JSON or XML tree the `--syn-*`
  it would have in the editor. `check:themes` holds the three inks to 4.5 on
  `--bg`, `--bg-panel`, `--bg-raised`, `--bg-elevated` and `--field-face`, and
  `--accent-ink` to 4.5 on `--bg-elevated`, `--row-hover` and `--field-face`.
- **Keyboard focus is one ring and one field edge, both global** (`ui.css`).
  Every control takes `2px solid var(--focus-ring)` at a 2px offset from one
  `:focus-visible` rule; a control clipped by its container moves only
  `outline-offset`, never the colour or the width. Every `input`, `textarea`
  and `select` swaps the ring for a 1px `--focus-ring` edge and the
  `--field-focus` halo, which neon, nyan and matrix switch off with
  `--tour-halo`. The edge is an outline over the border, so no component's
  `border` rule can outrank it. A wrapper that draws the field for a bare input
  is `.field-shell` and the input `.field-bare`; `.focus-ring` gives a
  field-shaped control the ring. A component never writes its own focus colour,
  and an `outline: none` sits only where a shell, or the caret of the one line a
  window types into, is the mark. Monaco keeps its own.
- **Off and layers are tokens.** A disabled control is `--opacity-off-soft`
  (0.7, where the ink dims too) or `--opacity-off` (0.5, a fill that keeps its
  colour); a `z-index` is a `--z-*` layer from `tokens.css`, `--z-local` and
  `--z-local-top` for a component's own stacking. `check:styles` fails a
  literal of either, in the global sheets too
  (`scripts/lib/stateLiterals.ts`).
- **A select in a toolbar is `.btn-select`** (`ui.css`): a native `<select>` drawn
  as a resting `.btn-sm`, with its chevron from `<AppIcon>`. Settings and the
  status bar keep their own selects; a second toolbar select uses this class.
- **Controls and glyphs use the predefined size scale — never a bespoke box.**
  `--control-h` (30px), `--control-h-sm` (26px) and `--chip-h` (20px) in
  `tokens.css` are the only heights a button, icon button or key chip may take,
  and `ui.css` already ships `.btn`, `.btn-sm`, `.btn-icon` and `.ql-kbd` for
  them. Never let a control's height fall out of padding + font-size: that is how
  the Esc chip drifted to 19px beside a 26px button, and it silently re-breaks on
  any type change. The smallest button is `.btn-icon-xs`, a `--control-h-xs`
  (24px) box round a glyph that may be smaller: WCAG 2.5.8's floor. A glyph
  button drawn smaller than that to keep a row's height (`.row-btn`, or
  `.hit-xs` on a bespoke one) keeps its drawn box and reaches 24px through an
  `::after` hit area, so no row moves. Reach for the existing class before writing CSS — three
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
  (scripts/checkThemeDepth.ts) fails the build if any theme's text, surfaces,
  border or resting control face lose contrast — the floors are a ratchet, never
  lowered to green a run.
- **Alignment.** Any full-width horizontal strip (toolbar, section header,
  dialog header) is a _band_: it carries `.band` and vertically
  centres its content with flexbox. Never fake vertical alignment with top
  padding — it drifts the instant a font size or line-height changes (that is
  what twice broke the sidebar/file-input alignment). Bands that sit at the
  same vertical position across the sidebar/main divider share a height so
  their content lines up by construction. The snippet document head is its own
  height (`--doc-head`, two fifths taller than the sidebar's search band,
  `--head-band`), so a snippet's name leads its text; the two no longer end on
  one line (maintainer, 2026-12-17). A sidebar section header, below
  the search band, lines up with nothing across the divider: it is as tall as
  its controls (`--control-h-sm`), ruled off from its list, with its count in a
  `.count-chip`; `.band-row` (`--band-row`) is for a band in the work area.
  The sidebar's search row holds the field alone. That head is part of the document: `--bg`
  with no rule, a `--font-xl` title over its tags, both flush left. A tag there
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
  focus trap). Its panel is DialogShell's, so a dialog picks its width with the
  `size` prop, never a pixel value: `small` (380, a confirmation or one-field
  prompt), `medium` (460, a form, a share or pairing flow, a list), `large`
  (720, a work surface; the tools open at it) or `huge` (1131, Settings), read
  from the `--dialog-*` tokens. Height follows the content. `:should-close-on-escape="false"`
  for dialogs holding unsaved input. A new tool is an entry in the registry
  (`src/Modules/TextTools/Domain/ToolRegistry/tools.ts`), a `Tool*.vue` panel, and a case in `TextToolDialog` /
  `QuickLookConvert` — never another dialog component. Every tool is a panel:
  there is no text-buffer/validate path left to fall back on.
- **A dialog's main button is the rightmost one.** In every action row the
  Cancel or Close comes first in the DOM and the primary (or the destructive
  act, in a confirmation) last, all right-aligned; Enter still submits through
  `type="submit"`, whatever the order. The row wraps rather than overflow the
  panel. The shell opens with focus inside: a field with `v-focus` (never
  `autofocus`, which fires once per page), else the primary, else the panel.
  `tests/e2e/Shared/Ui/Dialog/layout.spec.ts` holds every dialog to all of this in English and
  `en-XA`.
  Paste mode's row, the one action row outside `DialogShell`, follows the same
  rule: Cancel, then Compare, right-aligned under the Changed box
  (`tests/e2e/App/Comparison/pasteActions.spec.ts`).
- **An action row is one button size.** Every button in a `.dialog-actions` row
  is a `.btn`; the fill marks the main one, never a smaller neighbour. The share
  dialog once drew its secondary ways out as `.btn-sm` beside a full-height
  primary, and nothing failed: the layout spec compared no heights and opened
  that dialog with nobody picked. It now compares them, with someone picked.
- **A dialog is a sheet whose body scrolls, never the dialog** (#144, Q8). The
  panel is `--bg-raised` with no edge (`--dialog-edge` is the keyline on
  contrast, beacon and volcano). The header and the `#actions` row stay put and
  only `.dialog-body` scrolls; a form that keeps its `.dialog-actions` inside
  itself, so Enter submits, has them stick to the bottom of the body. Every tool
  opens at the one shared size (`TOOL_DIALOG_SIZE`, resized for all of them at
  once). A field is quiet: `--field-face` with a `--field-edge` border, which is
  transparent except on the keyline themes, and the accent on focus. A tool
  panel that styles its own input does the same, never `var(--border)`.
- **A tool fills its window**, in the dialog and in Quick Look alike. Its root is
  `.tool-panel` and each input or output box is a `.tool-box` (`ui.css`): the
  boxes share the free height equally and grow with the window, down to
  `--tool-box-min`, below which the host scrolls. Option rows keep their size,
  and a filling box has no resize handle. A box under a title row adds
  `.tool-box--titled`. What every tool repeats is a class under `.tool-panel`:
  `.tool-field` (`--line` for a single-line value, `--prose` off the mono face),
  `.tool-block`, `.tool-head`, `.tool-label`, `.tool-count`, `.tool-text`,
  `.tool-out` with `.tool-out-value`, `.tool-error` and `.tool-check`; a copy
  button is `.btn.btn-icon.btn-icon-xs`. A tool's stylesheet holds only what
  differs, written `.tool-field.its-name` so it outranks the shared rule. `tests/e2e/Modules/TextTools/dialogFill.spec.ts` holds every tool to it.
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
    Close ends a tab or dialog; Cancel leaves a dialog that has a Save beside
    it, keeping nothing; Discard drops unsaved edits; Clear empties an input,
    search or filter. Show in folder opens the file manager at a file, on a
    button and (Show in Folder) in a menu; never Reveal.
  - **Placeholders** for a body of text read "Paste or type <thing>…", plus
    ", or drop a file" where a drop works. A single-value field names what it
    wants.
  - **Ellipsis** only when more input follows (a dialog or a picker).
  - **Menus** group by job (Import ▸, Export ▸, Copy ▸, Display ▸, Zoom ▸, the
    Tools panel's groups); a shortcut never needs its submenu opened.
    `tests/menuMap.fixture.ts` holds both menus, native and in-app, to one map.

  `npm run check:i18n` fails on a `menu.*` label that is not Title Case and on
  wording the guide retired (`scripts/lib/labelRules.ts`).

- **User-facing text lives in the catalogue, never in source.**
  `src/Shared/I18n/en.json` is the single source, read by vue-i18n in the
  renderer and `@intlify/core` in main — so a menu label and the button that
  mirrors it cannot drift. Three rules decide where a string goes:
  - **`Domain/` exports key IDs and never calls `t()`.** It is pure (no Vue),
    and a string resolved at module load would freeze whatever locale the app
    started in. Components, stores and composables translate; `Domain/` hands
    them a `*Key`. The same trap catches a module-level `const X = t(…)`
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
  container visible in `tests/e2e/App/Locale/pseudolocale.spec.ts`. Regenerate with
  `node scripts/pseudolocale.ts` after editing `en.json`.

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
- New file formats go through the adapter registry — a `ComparisonAdapter`
  (`src/Modules/Comparison/Domain/Adapter/`) returning a `{ kind, ... }`
  comparable, listed ahead of the text adapter in
  `src/App/RendererProcess/Comparison/adapterFor.ts` — never special-case a
  format inside `DiffViewer`.
- Keyboard shortcuts: add to BOTH the hidden application menu (its section in
  `src/App/MainProcess/AppMenu/`, assembled by `installMenu.ts`) and the
  in-app menu (its section in `src/App/RendererProcess/AppMenu/`, drawn by
  `MenuBar.vue`); use `CmdOrCtrl` in accelerators and the `MOD` constant
  (`src/Shared/Ui/Keyboard/mod.ts`) in labels.

## Testing rules

- **Coverage is 100%** — statements, branches, functions and lines — over every
  `.ts` and `.vue` file under `src/` (`vitest.config.ts`), and `npm run check`
  enforces it on ubuntu. A new file with an untested line fails the build.
  There is no exclusion list and no `v8 ignore`, and the floor is never lowered
  to make a red run green. Units and component tests reach all of it; e2e
  coverage is not counted.
- **A component is tested by mounting it**, with plain Vue in jsdom, through
  `tests/Shared/Ui/mountComponent.ts`: it takes props, slots, a Pinia, a stand-in
  `window.api` and teleport targets, and gives back finders and the emitted
  events.
- **A fallback no input reaches is restructured, never excused.** `.at(-1) ?? ''`,
  `codePointAt(0) ?? 0` and `bytes[i] ?? 0` leave a branch arm no test can take,
  and there is no `v8 ignore`. Change the code until the type proves presence:
  iterate instead of indexing, slice by `lastIndexOf` instead of picking from a
  `split` (`fileNameOf` in `Shared/Kernel`), read `charCodeAt` from a string
  known to be bytes, end a `v-else-if` chain over a closed union with `v-else`,
  or return early from a guard that a test does reach.
- Vitest, jsdom environment (`tests/setup.ts` provides localStorage — Node's
  built-in one is broken in workers). Tests are TypeScript, under the same
  compiler flags and naming rules as the source. The tree under `tests/`
  mirrors `src/` — `tests/App/`, `tests/Modules/`, `tests/Shared/` — and a new
  test goes at its subject's mirrored path. `tests/Characterisation/` holds the
  frozen boundary suites, `tests/scripts/` and `tests/eslint-rules/` test the
  tooling, and fixtures live in `tests/data/`.
- **Interaction bugs split two ways, and each has a home — this is how the
  recurring UI regressions get caught.** _Event logic_ (does a backdrop click
  close only when the press began on the backdrop? does Space commit a tag?
  does Escape leave the snippet editor open?) is pulled OUT of the `.vue` file
  into a composable and unit-tested there — never left inline where nothing
  exercises it. The Mermaid-viewer resize-closes bug became
  `useBackdropClose` + `useBackdropClose.test.ts` (`src/Shared/Ui/Dialog/`);
  follow that pattern for any
  new event guard. _Layout_ (alignment, sizing, overlap) can't be asserted in
  jsdom — verify it in the Docker env with screenshots, and encode the
  invariant as a shared class/token (see the band system) so it can't drift.
- Every behavior change in `src/Modules/Sharing`, `src/Modules/Vault`, the
  Pinia stores, or the adapters needs a test in the same change. Crypto
  code additionally needs negative tests (tamper, wrong key, expiry).
- Keep Electron at the edge so the logic stays unit-testable: only
  `src/App/MainProcess/` and `src/App/WindowApi/index.ts` import it. A module's
  tests drive it through in-memory fakes of its ports, never a `vi.mock` of
  `electron` or `fs`; only the shell's glue, and the frozen suites that pin it,
  run against a mocked Electron. Follow that split for new main-process logic.
- UI-level changes are verified in the Docker test env (screenshots via
  `xdotool`/`scrot` inside the container; keyboard via `xdotool`, not the
  noVNC page — see `docker/README.md`).
- **End-to-end** tests live in `tests/e2e/`, mirroring `src/`: a spec sits in
  the folder of what it asserts (`Modules/QuickLook/compact.spec.ts`,
  `App/Boot/smoke.spec.ts`, `Shared/Ui/Dialog/layout.spec.ts`), and
  `check:mirror` fails a folder `src/` does not have; helpers live in
  `Support/`. Playwright drives the app's OWN Electron via `_electron` — no
  bundled browser, no network. `make e2e`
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
  `nativeTheme.themeSource` (`tests/e2e/Modules/Settings/systemTheme.spec.ts`).
- **E2E runs in parallel, and `--user-data-dir` is only half of what isolates a
  run.** Tests are distributed across `E2E_WORKERS` workers (`DEFAULT_WORKERS`
  in `tests/e2e/Support/workerEnv.ts` is the only place the number is written — the display
  pool reads the same constant), and across CI shards, test by test
  (`fullyParallel`). A spec whose tests depend on each other, such as a relaunch
  spec, keeps them in file order in one worker with
  `test.describe.configure({ mode: 'default' })`. Three globals a launched app reaches sit
  OUTSIDE userData, and `tests/e2e/Support/workerEnv.ts` scopes each to what it belongs to:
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
- **Timing budgets run alone.** The `*.perf.spec.ts` specs hold measured budgets (a
  collapse's style work, the first line of a large file, a tab switch, a
  keystroke, a zoom frame); beside other tests or on a shared CI runner they
  measure the contention, not the app. They skip unless `E2E_PERF` is set:
  `make e2e-perf` runs them on one worker in the container, and release
  verification runs it. Tighten a budget when the app gets faster; never loosen
  one to green a run.
- **A failing E2E keeps its trace.** Playwright clears `test-results/` at the
  START of a run, so a failure's trace is destroyed by the next run — which is
  how three sightings of the same intermittent were lost with nothing to show
  for them. `make e2e` copies the artifacts to a timestamped `e2e-failures/`
  folder before that can happen; open one with
  `npx playwright show-trace e2e-failures/<stamp>/<test>/trace.zip`. Never
  delete `test-results/` while chasing an intermittent.
- **`npm run check` runs on Windows in CI, not only at release.** `ci.yml`'s
  check job runs on `ubuntu-latest` and `windows-latest`, because the
  release build used to be the only place it ran on Windows and v0.4.10 met
  three Windows-only failures one tag at a time: a deprecation the install
  allowlist did not cover, a CRLF checkout that made a generated file compare as
  stale, and `npx` — a `.cmd` there, which `execFileSync` cannot spawn. None of
  them could fail a PR. When something is platform-shaped, prefer a form that
  works everywhere over one guarded by `process.platform`: spawn `process.execPath`
  against a package's own `bin`, compare generated text line-ending agnostically.
  E2E stays Linux-only (it needs Xvfb), so a Windows INTERACTION bug still has to
  be found by hand. The check job runs in parallel parts. ubuntu runs
  `check:static` and `test:coverage`; coverage is a measurement, not a test, so
  its floors are enforced there only. Windows runs `check:guards` (the script
  guards), the unit tests in two halves, and checks that the ESLint config loads.
  It does not re-run ESLint or typecheck: they read the same LF text under the
  same config on every OS, ubuntu proves them, and on Windows ESLint took 23–36
  minutes to say so again (#306). The build is proven by `e2e-build` and by the
  `packaged` job, which builds the real exe and runs both smokes. The release
  gate (`scripts/lib/releaseVerified.ts`) requires every part by name.

- **macOS-only E2E runs on the Mac, not in Docker.** Some window-lifecycle bugs
  cannot exist on Linux — closing the last window quits the app there
  (`window-all-closed`), so the "app alive with no main window" state is
  unreachable. Those specs guard themselves with
  `test.skip(process.platform !== 'darwin', …)` so `make e2e` stays green, and
  are run natively instead:
  `env -u ELECTRON_RUN_AS_NODE npx playwright test tests/e2e/<path>.spec.ts` after
  `npm run build`. **The `env -u` is not optional** — the agent shell exports
  `ELECTRON_RUN_AS_NODE=1`, which silently runs Electron as plain Node;
  the tell is `electron --version` printing a Node version and Playwright
  failing with `Process failed to launch!`. `tests/e2e/Modules/QuickLook/windowRecovery.spec.ts`
  is the worked example: it closes the main window, summons the launcher through
  the View ▸ Quick Look-up menu item (with no window there is no renderer to call
  `window.api`), then emits `activate` the way a Dock click does. It needs real
  windows, so it also skips unless `E2E_VISIBLE=1` is set, and only the
  maintainer sets it. A skipped spec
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
- **Node 22.24.0+** (`.nvmrc` `22.24.0`, `engines` `>=22.24.0`,
  `node:22.24.0-bookworm-slim`, CI's `node-version: 22.24.0` — keep all four
  in step). On an older major `npm install`
  warns `EBADENGINE` for the app and for `@electron/rebuild` / `node-abi`,
  which genuinely require it. Fix the local Node (`nvm use`); never widen
  `engines` to silence it. The git hooks hold the older 22.18, the hard floor:
  they run `scripts/hooks/preCommit.ts` and `prePush.ts` directly, and Node
  strips TypeScript natively from that release on.
- Four deprecation warnings on install are transitive DEV-only dependencies whose
  own packages are already at their latest, and nothing we import reaches them. `inflight`, `rimraf@2` and
  `glob@7` come from `electron-builder`; `glob@10` from
  `@intlify/eslint-plugin-vue-i18n`. They are upstream's to fix: do NOT add
  `overrides` to force newer versions into someone else's tool, which risks the
  installer builds (or the lint rules) for no security gain. Each is signed off
  by name in `scripts/lib/installWarnings.ts`. That list is a RATCHET in both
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
  host npm and the Dockerfile's in step on the major. The Dockerfile and every
  workflow install one exact version, `npm install -g npm@11.19.1`, never the
  floating `npm@11`: the release is built by whatever that line installs.
  Renovate moves all of them in one PR (the `npm` group) and never merges it
  by itself.
- **Renovate merges only lint, test and type tooling by itself.** Anything that
  ships, and anything that builds, transforms or packages what ships
  (`electron-builder`, `electron-vite`, `vite`, `rollup`, `esbuild` and their
  plugins, `@vitejs/*`, `@electron/*`, `vue-tsc`, `typescript`,
  `monaco-editor`, Node, npm and the GitHub Actions), waits for a person:
  `main` has no required checks, so an automerged build tool would be an
  unreviewed release. Every `actions/checkout` sets
  `persist-credentials: false` except the two jobs that push (`graph.yml`'s
  commit and `release.yml`'s version sync), which check out with their own
  app token.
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
