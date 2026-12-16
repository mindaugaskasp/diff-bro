# QA audit fixes — the test-strategy audit of 2026-12-16

Branch: `test/qa-audit`. Three other branches run beside this one (security:
main process, crypto and the LAN fence tests; frontend: renderer perf and
a11y; UI/UX: copy and visuals). Edits to e2e specs they also touch are kept to
helpers and the lines that had to change.

## Problem

The audit found intermittent e2e failures with one root cause each, tests that
cannot fail (an expectation built by the function under test, a
`not.toThrow` standing for an effect), fakes that contradict the policy they
stand in for, regressions guarded only by e2e, e2e sleeps standing in for
"done", shared resources a run leaks into, and no automated run of what a PR
cannot afford (mutation floors, the theme sweep, perf budgets, flakes, macOS).

## Decisions

| #   | Decision |
| --- | -------- |
| D1  | Monaco is typed into through `tests/e2e/Support/monaco.ts` only (`focusEditor`, `typeInEditor`, `insertInEditor`). `no-restricted-syntax` in the `tests/e2e` ESLint block refuses a `click()` on `.editor` or `.monaco-editor` anywhere else. |
| D2  | `expect.poll` evaluates its callback outside its retry: a throwing callback fails at once. A file that may not exist yet is polled through `Support/fileText.ts` (null while missing), and the same ESLint block refuses `expect.poll(() => readFileSync(…))`. This, not focus, was the "Save as file → ENOENT". |
| D3  | Every e2e profile carries `log-location.json` pointing at `<profile>/logs`. On macOS Electron's logs folder is `~/Library/Logs/diffbro`, shared with every other run and the installed app, so the fixture read other runs' errors as this test's. |
| D4  | Network sharing is off in every e2e profile (`lan.json`), on only through `freshProfileDir({ hasLan: true })` or the `hasLan` fixture option. `withoutLan` stays for the specs that already call it. |
| D5  | A store file that is there but does not parse is never written over: the vault (renderer store, like #300) and the trust store (main, `TrustFileGateway`). Settings fall back to defaults: they hold no work. |
| D6a | A store write main refuses is reported by Persistence through a listener (`STORE_FAILURES`), which the shell turns into a sidebar notice: Persistence importing the UI store would be a cycle (`useUiStore` imports `storeText`). |
| D6  | A write that fails where the person chose (`EACCES`, `EROFS`, a vanished folder) is the refusal `not-written` and a notice, not an internal error and the crash-report dialog. |
| D7  | Frozen `tests/Characterisation` suites were edited only where their expectation was the subject itself, or a fake had to carry a new port field; each commit says so. |
| D8  | The Settings-height guard asserts a share of the window (> 0.65), not pixels: the UI branch moves the dialog to `min(72vh, 700px)`, which keeps it. It is red at the original 380 px pane basis (0.57) but not at the 494 px intermediate (0.70): 3a406d5e was a design number, and no pixel-free invariant tells 494 from 529. |
| D9  | Mutation floors live in `stryker.config.ts` as a prefix map (90 sealing and vault crypto, 80 a main-process core), chosen by the `--mutate` glob; `MUTATE_BREAK` overrides. They run in `mutation.yml` weekly and on a push to main that touches them, never on a PR. |
| D10 | New scheduled work goes in new workflow files (`nightly.yml`, `macos-nightly.yml`, `mutation.yml`); `ci.yml` and `release.yml` are other branches'. Actions pinned to full SHAs with the version beside them. PRs keep zero retries. |
| D11 | Windows interaction stays manual: `docs/release-checklist.md`. A Windows Playwright job is not cheap — e2e needs X11 for the clipboard pool, and the tray and sign-in need a real desktop session. |

## Findings

| id | change | proof | status |
| -- | ------ | ----- | ------ |
| 1 | `typeInEditor`/`insertInEditor`/`focusEditor`; 70 raw `.editor` and 9 `.monaco-editor` sites migrated; ESLint guard for both and for a throwing `expect.poll`; `fileText`; per-profile log folder | `file.spec` "File menu" failed 4/4 on the host with ENOENT once focus waited; root cause was `expect.poll`'s unguarded callback. `compare.spec` timed with and without `focusEditor`: 21.5 s vs 21.5 s / 21.1 s vs 20.2 s for 3 repeats — no budget cost | done |
| 2 | `history.spec` `editSnippet`: save-or-Escape-then-viewing inside `toPass({ timeout: 15_000 })` | history.spec 8/8 on host | done |
| 3 | `Support/clipboard.ts` `clipboardText`, polled at 19 one-shot reads | specs green on host (mac clipboard, one worker) | done |
| 6a | after `rotate()` a seal is signed by the new key: old key unknown-signer, old key under the new fp bad-signature | red with `rotate` keeping the old private key | done |
| 6b | `.diffbrokey` cap with a valid key padded to exactly 64 KiB (read) and +1 (refused) | both off-by-one mutants red | done |
| 6c | LAN fake `ttlFault` delegates to `ttlRefusal`; expired and over-a-week send cases | red with `OfferService`'s TTL check removed | done |
| 6d | Vault `update` with 1000 h held to a week through the app's wiring | red without `keepSpan`'s clamp | done |
| 7 | unit guards: `sealableFromDraft` with `reactive()` (DataCloneError), RunButton Stop while `canRun` is false, TrustedKeyRow focus on reopen, Settings height share | each red against its revert (4550671b, 7b521b87, 8b39e413; 3a406d5e see D8). e12608ae (three own-key lookups) and 73cbb9fa (named address) reverted locally: their characterisation and LAN suites go red | done |
| 8 | Lender ttl pinned to `'expired'`; DiffShareService file name recomputed from the ciphertext; storageFolder narrows and rejects malformed answers; Keys/Sealing `toBeDefined` pinned; fingerprint `/^[0-9a-f]{32}$/`; five `not.toThrow`-only tests assert their effect | suites green | done |
| 9 | LAN off by default (D4) | LAN, Sharing, Mail, dialog-layout specs: 67 passed on host | done |
| 10 | `gitIn` with no system/global config and HOME inside `.git`; sealedBackup backups inside the profile; `runSecondInstance` rejects after 8 s, used by openWith and commands | sealedBackup green on host; Merge/Cli specs skip on a Mac without visible windows — not run here | done |
| 11 | 400–1200 ms sleeps before measurements become `toPass`, a scroll that lands, a Mermaid ink sample that reads, the editor's lines plus two frames (`Support/frames.ts`) | 50 passed on host | done |
| 12 | **Bug, reproduced:** an unparseable `vault.json` was replaced on the next save. Fixed (D5) with a sidebar notice | `vaultDesk.test` and `vaultUnreadable.spec` red, then green | done |
| 13 | Characterisation retirement pilot | see "Pilot" | see below |
| 14 | `break` per module (D9), JSON report; `mutation.yml` (globs comma-listed: Stryker splits `--mutate` on commas, so a brace glob matched nothing) | on the host: sealing 97.80 % (214 killed, 5 survived; floor 90), vault crypto 90.13 % (201 killed, 22 survived; floor 90, passes by a hair); the workflow has not run | done |
| 15–17 | `nightly.yml` (theme sweep + perf budgets on one worker; `--repeat-each=3` with `scripts/flakeSummary.ts` into the job summary and an issue on failure, `issues: write` on that job only); `macos-nightly.yml` (`npx vitest run` + darwin-gated specs with `E2E_VISIBLE=1`) | `tests/scripts/flakeTally.test.ts`; workflows not yet run | done |
| 18 | e2e: import refused as not-for-you, expired, tampered; corrupt vault, trust store and settings at launch; export into an unwritable folder. **Two more bugs:** the trust store was replaced like the vault, and an unwritable export raised the crash-report dialog — both fixed red→green | all green on host | partly: **a fourth bug, fixed:** with the data folder read-only (a read-only `vault.json` alone is no test: the store writes beside and renames), saving a diff said only "Saved — expires in 1 h." while nothing reached disk — `keepText` fired `storeSave` and never read its answer. It now reports a refused write through `Persistence/storeFailures.ts`, and the shell (`Window/installStoreFailureNotice.ts`) says "Couldn’t save that change to the data folder." `storeUnwritable.spec` red, then green. The cancelled-dialog sweep is not done |
| 19 | the diff-worker race waits on its own `unhandledrejection` listener; Stop's output check after two frames; onboarding absences after render | green on host | partly: `diff.spec` 6 s (a notice outliving toasts — wants `page.clock`), `deepHtml`, Merge `gitCompare`/`resolve` (Linux-only), `stopAfter` (deliberately lets main's sped-up clock run), `releaseTourCard` (IPC arrival) left |
| 20 | `docs/release-checklist.md` (D11) | — | done |
| 21 | Runner fake applies `typedPathRefusal`; bare name, `//host/share` and a non-program refused before asking | share case red with the UNC check removed | done |

## Pilot: retiring a Characterisation suite (Spreadsheet)

Spreadsheet was picked because no other branch touches it and its frozen suite
mocks nothing. Both runs over the same 1901 mutants of
`src/Modules/Spreadsheet/{Domain,Application,Infrastructure}` (no `.d.ts`):

| suite alone | killed or timed out | survived | no coverage | score |
| ----------- | ------------------ | -------- | ----------- | ----- |
| `tests/Modules/Spreadsheet` | 1636 | 220 | 45 | 86.06 % |
| `tests/Characterisation/Spreadsheet` | 1730 | 162 | 9 | 91.00 % |

164 mutants are killed by the frozen suite alone. Ported so far: `toCsv` (24 —
the CSV formula-injection guard had no typed test at all) and
`builtinFormatCode` (22); a re-run of the typed suite on those two files kills
59 of 59. Left to port before the suite can go, by file: `changeRegister` 49,
`SheetParser` 23, `headerPairing` 8, `registerHeader` 7, `alignSheetRows` 5,
`SheetDiffFactory` 3, `DelimitedParser` 3, `delimitedKind` 3, and 1–2 each in
nine more. `tests/Characterisation/Spreadsheet/subject.ts` is imported by the
Comparison characterisation suite and moves beside it when the rest goes.
Verdict: not retirable yet; the procedure below works, and the gap is about a
day's porting.

## The per-module procedure

1. Score the module's typed suite alone, globs comma-listed (Stryker splits
   `--mutate` on commas, so a brace glob matches nothing) and declaration files
   left out (Babel cannot instrument a `.d.ts`):
   `MUTATE_SUITE=tests/Modules/<X> MUTATE_BREAK=0 npm run mutate -- 'src/Modules/<X>/Domain/**/*.ts,src/Modules/<X>/Application/**/*.ts,src/Modules/<X>/Infrastructure/**/*.ts,!src/**/*.d.ts'`,
   and keep `reports/mutation/mutation.json` as `modules.json`.
2. Score the frozen suite alone the same way with
   `MUTATE_SUITE=tests/Characterisation/<X>`, kept as `characterisation.json`.
3. List the mutants the frozen suite kills and the typed one does not (same
   file, mutator, location and replacement).
4. For each, write a typed test at the mirrored path under `tests/Modules/<X>`
   that kills it, and see it fail against the mutant first.
5. What pins persisted bytes or a golden file moves to
   `tests/Compatibility/<X>/` (small, typed, no `vi.mock`), never retired.
6. Re-run step 1: the typed suite must now kill everything step 2 did.
7. Delete `tests/Characterisation/<X>`; move any `subject.ts` other suites import
   beside its importers first. Coverage stays 100 %.
8. Not for LAN, Sharing or Vault until their own branch.

## Not done, and why

- #13 retirement beyond the pilot, and the pilot's port if the runs show work
  left (see Pilot).
- #18 the cancelled-dialog sweep.
- #19 the sites listed above.
- The new workflows have not run: they need a push.

## Verification

- `npm run check`: green. Coverage 100 % — statements 25577/25577, branches
  15952/15952, functions 9406/9406, lines 21804/21804; 11544 tests passed.
- The whole e2e suite on the macOS host, hidden windows, one worker: 801
  passed, 146 skipped (visible-window and Linux-only specs), 5 failed. None of
  the five files or the helpers they use changed on this branch: `fileMenu` and
  `segmentedNav` drive the in-app `.menubar`, which macOS does not render;
  `core` expects `Ctrl` where a Mac shows `Cmd`; `toolsFill` JSON and XML
  measure the launcher's boxes on the host. Specs that need X11 or visible
  windows (Merge, Cli, openWith, Quick Look summoning) were not run here.
- Mutation on the host: sealing 97.80 %, vault crypto 90.13 %; Spreadsheet
  pilot as above.
