# Security audit fixes

Branch `fix/security-audit`. Each finding was checked in the code first. Where
the code changed, a test was written and seen to fail before the change, then
seen to pass after it. The three findings marked VERIFY were proven with a red
test before anything changed.

## Findings

| #   | Change                                                                                                                                                                                                                                                                                                                                                                              | Test (red → green)                                                                                                                                                                                                                                                       | Status                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1   | `devUrl()` returns nothing in a packaged build, and `applyHeadlessSwitches` does nothing there. The kill switch, the navigation block and both windows read `devUrl()`.                                                                                                                                                                                                             | `tests/App/MainProcess/Window/devUrl.test.ts`, `tests/App/MainProcess/Boot/applyHeadlessSwitches.test.ts`                                                                                                                                                                 | done                                                                       |
| 2   | Main holds the destination from the `diffbro backup <path>` argv (`BACKUP_ARCHIVE.holdTarget`, spent once). `config:backupTo` carries only the bundle and the passphrase. Main enforces the 8-character passphrase minimum. `checkDestination` refuses UNC and device paths.                                                                                                         | `tests/Modules/Sharing/Contract/BackupConfigToChannel.test.ts`, `tests/Modules/Backup/Infrastructure/checkDestination.test.ts`, `ArchiveService.test.ts` (`seven!!`), `Characterisation/Cli/Route.test.ts`                                                               | done                                                                       |
| 3   | VERIFY. git is found by scanning the absolute `PATH` entries (`gitProgram`, `hostGitProgram`), and PowerShell is named under `%SystemRoot%`.                                                                                                                                                                                                                                         | `GitGateway.test.ts` and `gitConfig.test.ts` showed the program `git` (bare); `windowsFileDropListCommand.test.ts`; `gitProgram.test.ts` uses a fake Windows `Path`                                                                                                      | done (reproduced by test)                                                  |
| 4   | Every `uses:` is pinned to a commit SHA, with the version in a comment. Workflows default to `permissions: contents: read`, with grants per job. ci.yml changes only `uses:` lines and `permissions:`.                                                                                                                                                                               | YAML parsed in strict mode                                                                                                                                                                                                                                                | done                                                                       |
| 5   | Renovate pins action digests (`helpers:pinGitHubActionDigests`). Runtime `dependencies` never automerge.                                                                                                                                                                                                                                                                             | JSON parses                                                                                                                                                                                                                                                              | done                                                                       |
| 6   | The offer inbox digests the decoded iv ‖ tag ‖ ciphertext. `isShareShaped` refuses fields the format does not have.                                                                                                                                                                                                                                                                 | `OfferInboxGateway.test.ts` (an extra field, a reordered `to`, reordered `keys`), `Sharing/Domain/Sealing/isShareShaped.test.ts`                                                                                                                                          | done                                                                       |
| 7   | Trust file, identity files and retired keys are written atomically and `0o600` (`replaceFile`). The trust file is never written over while it is unreadable (`trust-store-unreadable`). `identity.pub` is derived from `identity.key` on load. `openSealed` recomputes a trusted key's fingerprint (`bad-trusted-key`).                                                             | `TrustFileGateway.test.ts`, `IdentityFilesGateway.test.ts`, `IdentityStoreService.test.ts`, `openSealed.test.ts`                                                                                                                                                         | done                                                                       |
| 8   | Binding v2 (`snippetBindingV2`) holds the secret flag, and an entry on it carries `binding: 2`. Changing the flag seals the content and every version again. An older entry moves to v2 the first time it opens. MCP chooses the binding from the entry's own field. v1 still opens, and the golden files are untouched.                                                            | `Snippets/Renderer/Entry/secretBinding.test.ts`, `Characterisation/Claude/McpServer.test.ts` (a flipped flag is not shared)                                                                                                                                              | done                                                                       |
| 9   | Windows auto-detection no longer searches `C:\php`, `C:\xampp\php` or `C:\laragon\bin\php\*` (Browse… still reaches them). Programs stay in `PATH` order; `newestFirst` was removed.                                                                                                                                                                                                   | `Runner/Infrastructure/searchFolders.test.ts`, `ProgramFinderGateway.test.ts`                                                                                                                                                                                            | done                                                                       |
| 10  | `isKeychainProtecting` treats Linux `basic_text` as no keychain.                                                                                                                                                                                                                                                                                                                     | `App/MainProcess/Security/isKeychainProtecting.test.ts`                                                                                                                                                                                                                  | partly: no UI reports "no keychain" today, so there is nowhere to surface it |
| 11  | Every session, including those made after `session-created`, gets: the request filter, permission request, check and device handlers that answer no, and HID/serial/USB choosers that choose nothing.                                                                                                                                                                              | `installNetworkKillSwitch.test.ts`; e2e `App/Security/offlineLaunch` green                                                                                                                                                                                                | done                                                                       |
| 12  | `authTagLength: 16` on every AES-GCM decipher.                                                                                                                                                                                                                                                                                                                                       | a 4-byte tag in `openSealed` (content and wrapped key), `openSnippets`, both cipher gateways and `openText`                                                                                                                                                               | done                                                                       |
| 13  | Loopback is never a peer: `isPeerAddress`, `connectToPeer`, `reachableAt`, and the discovery source filter. `listenOnPrivate` drops non-private binds. Adds the tests the QA audit asked for.                                                                                                                                                                                       | `Characterisation/LAN/{Addresses,Discovery,Sockets,Frames}.test.ts`, `listenOnPrivate.test.ts` (pauseOnConnect), `connectToPeer.test.ts`, `newSharingService.test.ts`                                                                                                   | done                                                                       |
| 14  | Confirmation and `openExternal` both use `new URL(text).href`, so the host is shown in punycode.                                                                                                                                                                                                                                                                                     | `Links/Application/openConfirmed.test.ts`                                                                                                                                                                                                                                | done                                                                       |
| 15  | Mermaid belongs to the frontend agent.                                                                                                                                                                                                                                                                                                                                               | —                                                                                                                                                                                                                                                                        | skipped by assignment                                                      |
| 16  | `clipboard:readFiles` answers only within 2 s of a Ctrl or Cmd+V that main saw in `before-input-event` for that page, once per press (`PASTE_GESTURES`).                                                                                                                                                                                                                             | `FileReadService.test.ts`, `pasteGestures.test.ts`, e2e `Clipboard/pasteFiles.spec.ts` (a key press inside the page alone reads nothing)                                                                                                                                 | done                                                                       |
| 17  | MCP stdin is read with `cappedLines`, so a line is never held past 2 MB + 1 byte. `allowScripts` was re-approved to `electron@42.11.18`. Grant rollback and Ed25519 domain tags are report only.                                                                                                                                                                                   | `Claude/Infrastructure/cappedLines.test.ts`                                                                                                                                                                                                                              | partly                                                                     |
| 18  | VERIFY. Pages are served from `diffbro://bundle` (`registerBundleScheme`, `serveBundle`, `bundledFile`). The kill switch passes `diffbro://bundle/` and no longer passes `file://`. The `grantFileProtocolExtraPrivileges` fuse is off.                                                                                                                                              | e2e `App/Security/fileProtocol.spec.ts`: it read `/etc/hosts` before the change and is refused after it. `bundledFile.test.ts`, `serveBundle.test.ts`                                                                                                                    | done (reproduced)                                                          |
| 19  | release.yml has `actions/attest-build-provenance` and a `SHA256SUMS` asset. The asar-integrity fuse is left off (see below).                                                                                                                                                                                                                                                         | —                                                                                                                                                                                                                                                                        | partly, needs maintainer                                                   |
| 20  | Admit only on-link remotes (`isOnLink` against the bound interface's netmask). Skip tunnel and virtual interfaces by name. Count `Admission` per IPv6 /64.                                                                                                                                                                                                                           | `admitPrivate.test.ts`, `isOnLink.test.ts`, `Addresses.test.ts`, `Admission.test.ts`, `remoteBlockOf.test.ts`; e2e LAN suite green                                                                                                                                       | done; "ask before going visible on a new network" left as a follow-up       |
| 21  | Not implemented (see decisions).                                                                                                                                                                                                                                                                                                                                                     | —                                                                                                                                                                                                                                                                        | needs maintainer                                                           |

## Decisions

- **1. Read the flag at call time.** `devUrl()` is a function that checks
  `app.isPackaged` when it is called. A module-level constant would load
  Electron's `app` at import time, which breaks every suite that imports main
  without mocking Electron. The variable itself is still read once, at load.
- **2. Backup destination.** The window keeps `pendingPath`, but only to show it.
  Main spends the held destination on a single write attempt. When nothing is
  held, the answer is `no-backup-target`.
- **3. Finding git.** git is found by walking `PATH`, not resolved through a
  shell. When `PATH` has no git, the gateway answers that and never falls back
  to the bare name.
- **6. Older replay records.** `seen.json` entries written before this change
  hold the old JSON digest. An item declined before upgrading could therefore
  be offered once more until it expires. That is accepted.
- **7. Bad trust entries.** A trust entry whose keys do not compute its
  fingerprint is refused as `bad-trusted-key`, the same code a key that does
  not parse already used. A swapped signing key now reads that way too
  (the characterisation was updated).
- **7. Unreadable trust file on restore.** A trust file that is present but
  unreadable refuses every write, including a configuration restore. The person
  has to remove or repair it, as #300 decided for snippets.
- **8. Changing the secret flag is async.** `setSnippetSecret` now returns a
  promise, so `SnippetColorMenu.vue` gained a `void`. If the key cannot be had,
  the flag is left as it was and `keyError` says why. A version that no longer
  opens is dropped when the entry is sealed again.
- **13. Loopback.** It stays private for binding and admission, which the
  socket tests rely on. It is refused only where a peer is chosen: connect,
  announcements and the discovery source.
- **16. Gating on `before-input-event`.** It carries key presses from the OS
  and nothing a page can make up. Playwright's key presses reach the page past
  it, so the e2e emits the event itself before pressing.
  **Real-keyboard verification is still owed**: run it in Docker with xdotool.
- **18. Scheme name.** The scheme is `diffbro` and the host is `bundle`. The
  pages' CSP is unchanged, since `'self'` is now the bundle origin.
  `bundledFile` compares protocol and host, because Node gives no origin to a
  scheme it does not know.
- **20. Interface flags.** Node exposes none (no POINTOPOINT and the like), so
  tunnels are recognised by name only.

## Left for the maintainer

- **17, grant rollback.** A copy of an older signed `claude-grant.json`
  re-enables the connection. A counter kept in the data folder would not help:
  whoever can restore the grant can restore the counter. A real fix needs state
  the attacker cannot roll back, such as a keychain item holding the current
  grant's nonce. That is more than a small change; decide whether it is worth
  it.
- **17, Ed25519 domain tags.** The signatures over `payload ‖ audience`, the
  rotation record and LAN acks carry no context tag. Adding tags changes the
  wire formats (`diffbro-share/4`, `diffbro-key/2`), so it belongs with the
  next format bump. Report only, by assignment.
- **19, asar integrity fuse.** electron-builder 26.18 writes the ASAR hash
  whether or not the build is signed (Info.plist `ElectronAsarIntegrity` on
  macOS, an `INTEGRITY/ELECTRONASAR` resource on Windows), and flips fuses
  before re-signing ad hoc.
  - It was turned off in a807dc1d for "damaged" launches.
  - That was before 0a14ab94 added `resetAdHocDarwinSignature`, which fixed the
    real cause, and it was never tried again.
  - Re-test before turning it on: `enableEmbeddedAsarIntegrityValidation: true`,
    then `build:mac`; quarantine and install the DMG and launch it; tamper one
    byte of `app.asar` and check the launch aborts. Then do the same with
    `build:win`.
  - If it passes, turn it on and update `docs/packaging.md` and the
    electron-builder.yml comment.
- **19, signing.** Signing needs the following:
  - **macOS Developer ID:** `CSC_LINK`, `CSC_KEY_PASSWORD`, and removing
    `mac.identity: null`.
  - **macOS notarisation:** one of
    - `APPLE_ID` + `APPLE_APP_SPECIFIC_PASSWORD` + `APPLE_TEAM_ID`;
    - `APPLE_API_KEY` + `APPLE_API_KEY_ID` + `APPLE_API_ISSUER`;
    - `APPLE_KEYCHAIN` + `APPLE_KEYCHAIN_PROFILE`.
  - **Windows Authenticode:** either `WIN_CSC_LINK` + `WIN_CSC_KEY_PASSWORD`,
    or Azure Trusted Signing (`win.azureSignOptions` plus `AZURE_TENANT_ID`,
    `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`).
  - Each set goes on the matching `build:*` step in release.yml.
- **20, ask before going visible on a new network.** No existing prompt or
  network-identity pattern can be reused for this, so it needs design work.
- **21, HMAC over `trusted-keys.json`.** Signing with a key derived from the
  vault key is simple. The migration the finding asks for ("sign on first
  trusted load") is not safe: deleting the MAC makes the file look unsigned
  again, and the next load would trust and sign whatever an attacker wrote.
  - A safe migration needs a marker that cannot be rolled back, for example a
    flag inside the vault-key-sealed session/settings or a keychain item.
  - It also needs a decision on what a locked keychain does to the trust store:
    refuse every sealing operation, or read without verifying.
  - Both are maintainer decisions. 7 already closes the related gaps that need
    no key (atomic writes, recomputed fingerprints, no overwrite while
    unreadable).
- **10, surfacing the keychain state.** No UI reports "no keychain" today, so a
  `basic_text` Linux install keeps its keys marked plain and says nothing.
  Showing it needs a new notice; that is a UX decision.
