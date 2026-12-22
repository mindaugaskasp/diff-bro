# DiffBro — IPC & security architecture

DiffBro is an **offline-only** desktop app built on Electron. Its whole security
posture rests on one idea: **the renderer (the UI) is treated as hostile.** If a
bug or a malicious diff ever ran code in the renderer, it must not be able to
read your keys, touch arbitrary files, or send anything over the network.

Electron runs two separate OS processes, and everything below is about the wall
between them:

- **Main process** — trusted. Has Node, `fs`, `crypto`, dialogs, the OS
  keychain. All real work happens here.
- **Renderer process** — sandboxed and untrusted. Vue + Pinia only. No Node, no
  Electron, no `fs`, no network.

They cannot call each other's functions directly. They communicate **only** over
**IPC** (Inter-Process Communication) — named message channels — and the renderer
can reach those channels **only** through the fixed bridge the preload exposes as
`window.api`.

Each channel is defined once, in its module's `Contract/` folder, by
`defineChannel` (`src/Shared/Ipc`): a name, a Zod schema for its one request
object, and a `Result` schema for its answer. Main parses every request with
that schema before the handler runs, so a malformed or oversized request never
reaches it. Before that, main checks who is asking: a request is answered only
when it comes from the top frame of one of the app's own windows and that
frame is showing one of the app's own pages (`diffbro://bundle`, or the dev
server while `npm run dev` serves one). A frame inside the page, a page of any
other origin, a frame that is already gone and web contents that are no window
of the app are all refused the way a malformed request is, before the schema
reads a byte. The preload (`src/App/WindowApi`) turns every channel into a
`window.api` method and forwards; it validates nothing, because a compromised
renderer could bypass it.

---

## The processes and the bridge

```mermaid
flowchart LR
  subgraph REND["RENDERER — sandboxed, untrusted"]
    UI["Vue components &amp; Pinia stores<br/>no Node · no Electron · no fs · no network"]
  end

  subgraph PRELOAD["PRELOAD — App/WindowApi"]
    API["window.api<br/>one method per channel · the ONLY surface the renderer can call"]
  end

  subgraph MAIN["MAIN PROCESS — trusted (Node · fs · crypto)"]
    IPC["registerChannels<br/>parses every request with its channel's schema"]
    FILES["Comparison<br/>path provenance allowlist + per-type size caps"]
    XLSX["Spreadsheet<br/>bomb caps · formulas captured, never evaluated · DOCTYPE reject"]
    VAULT["Vault / Sharing<br/>AES-256-GCM · Ed25519"]
    LOGGER["ErrorLog<br/>local daily error log"]
    SEC["App/MainProcess/Security<br/>kill switch · deny-all perms · will-navigate"]
  end

  subgraph OS["OS resources"]
    DISK[("Disk &amp; userData<br/>files · settings · logs")]
    KEY[("OS keychain<br/>safeStorage")]
    NET(("Network"))
  end

  UI -->|"window.api.foo(request)"| API
  API -->|"ipcRenderer.invoke('channel', request)"| IPC
  IPC --> FILES
  IPC --> XLSX
  IPC --> VAULT
  IPC --> LOGGER
  FILES --> DISK
  LOGGER --> DISK
  VAULT --> KEY
  SEC -->|"cancels every non-file/blob/data request"| NET
```

Every arrow the renderer participates in goes **through `window.api` → IPC**.
There is no other door.

---

## What is blocked, and where

These are the non-negotiables from [standards.md](standards.md), and the file
that enforces each:

| Guard                                                 | What it stops                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Where                                                                                                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Sandbox + `contextIsolation`**                      | Renderer has no Node/Electron globals; can't `require('fs')`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `src/App/MainProcess/Security/hardenedPreferences.ts` (webPreferences, both windows)                                                                         |
| **Network kill switch**                               | `webRequest.onBeforeRequest` cancels every request that isn't `file:`/`blob:`/`data:` (fetch, XHR, images, workers…)                                                                                                                                                                                                                                                                                                                                                                                                                            | `src/App/MainProcess/Security/installNetworkKillSwitch.ts`                                                                                                   |
| **CSP**                                               | `connect-src 'self'`, `object-src 'none'` — second layer against outbound requests                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the `<meta>` in `src/App/RendererProcess/index.html` and `quicklook.html`                                                                                    |
| **Deny-all permission handler**                       | `setPermissionRequestHandler` rejects camera, clipboard-read, geolocation, everything                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `src/App/MainProcess/Security/installNetworkKillSwitch.ts`                                                                                                   |
| **`will-navigate` / `setWindowOpenHandler`**          | Renderer can't navigate away or open external windows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `src/App/MainProcess/Security/denyNavigation.ts`                                                                                                             |
| **Only the app's own page is answered**               | `isOwnFrame` takes Electron's `senderFrame`: it must be the top frame (`parent === null`), its URL must be on the bundle's origin (or the dev server's, never in a packaged build), and its web contents must belong to one of the app's windows. `hostOf` asks it for all 134 channels, for the channels a window waits on (answered `null`) and for the two one-way messages (ignored). So a frame a diagram or a rendered snippet managed to embed, or a page the window was somehow navigated to, has no `window.api` that main will answer | `src/App/MainProcess/Security/isOwnFrame.ts`, `isAppPage.ts`, `src/App/MainProcess/startModules.ts` (`hostOf`)                                               |
| **Every request is parsed in main**                   | A channel's handler runs only after its Zod schema has parsed the request; a request that fails is rejected with `bad-request`, and a fault crosses only as `internal-error`, never with its message                                                                                                                                                                                                                                                                                                                                            | `src/Shared/Ipc/registerChannels.ts`, `route.ts`                                                                                                             |
| **Path provenance allowlist**                         | `file:read` only serves a path the user actually picked, dropped, pasted or named on the command line — not one the renderer invents — and never one under the profile folder                                                                                                                                                                                                                                                                                                                                                                   | `src/Modules/Comparison` (`ReadGateService`), lent by `src/App/MainProcess/Comparison/comparison.ts`                                                         |
| **A store name is a key, never a path**               | `store:load` / `store:save` turn a renderer-supplied name into `<data dir>/<name>.json`, so a traversing one escaped the folder and `trusted-keys` reached the trust store through a key/value channel. The name must be one of `STORE_NAMES` — the closed set the stores actually use — and anything else is REFUSED, not sanitised into an adjacent file                                                                                                                                                                                      | `src/Modules/Vault` (`storeNames.ts`, `isStoreName.ts`, `SaveStoreChannel.ts`), `src/App/MainProcess/Vault/vault.ts`                                         |
| **Streamed window bounds**                            | `stream:lines` serves only a session token main issued, for a side and a line range that is validated and **refused** (never clamped) when out of range or wider than the row ceiling; the paths behind a session clear the same provenance gate as any other read                                                                                                                                                                                                                                                                              | `src/Modules/Comparison` (`StreamLinesChannel.ts`, `StreamSessionService.ts`)                                                                                |
| **A request's size is capped before a blocking call** | `store:save` takes a store no longer than its name allows (`storeCharLimit`: 256 MiB of text for the two libraries, 16 MiB for the rest), `vault:encrypt` and `diff:exportFile` take at most `MAX_REQUEST_TEXT_CHARS`, and a configuration backup's bundle is measured in main (`isJsonWithin`) before any dialog. Each of these ends in one synchronous write, cipher or `JSON.stringify`                                                                                                                                                      | `SaveStoreChannel.ts`, `SealTextChannel.ts`, `ExportTextChannel.ts`, `ArchiveService.ts`, `src/Shared/Kernel/maxRequestTextChars.ts`                         |
| **A key is trusted only after main asks**             | `share:addTrustedKeyNamed` recomputes the fingerprint, checks the name, then shows a native dialog with that name and fingerprint; Cancel is the default button, and a refusal stores nothing. The window's own naming dialog is not the confirmation: a compromised window could otherwise put a key on the clipboard, read it back through `share:peekClipboardKey` and trust it unseen                                                                                                                                                       | `src/Modules/Sharing` (`KeyOfferService.trust`, `TrustKeyChannel.ts`), `src/App/MainProcess/Sharing/isQuestionConfirmed.ts`                                  |
| **Keys never cross IPC**                              | Vault/identity keys stay behind `safeStorage`; only ciphertext is ever returned. Key bytes are the branded `KeyMaterial` type, which no channel schema can carry                                                                                                                                                                                                                                                                                                                                                                                | `src/Modules/Vault` (`CipherService`, `VaultKeyService`), `src/Shared/Kernel/KeyMaterial.ts`                                                                 |
| **Untrusted-input caps**                              | Import files get size caps, shape validation, recomputed fingerprints; `.xlsx` gets decompression-bomb caps, a cell budget, a per-cell formula-length cap and a ceiling on how many cells may carry extras                                                                                                                                                                                                                                                                                                                                      | `src/Modules/Comparison`, `src/Modules/Spreadsheet/Domain/Xlsx/` (`InflationPolicy.ts`, `formulaCap.ts`, `rejectDoctype.ts`), `src/Modules/Sharing`          |
| **Export format allowlist**                           | `diff:exportFile` is the ONE place the app writes renderer-supplied text. The extension comes from a fixed table in main keyed by a `format` name, never from the renderer's own string, so no caller can ask for an executable one; CSV output additionally defuses fields a spreadsheet would run as formulas (`=`, `+`, `-`, `@`)                                                                                                                                                                                                            | `src/Modules/Comparison/Application/ExportService.ts`, `src/Modules/ImageExport/Domain/exportTarget.ts`, `src/Modules/Spreadsheet/Domain/Delimited/toCsv.ts` |
| **Restored bundles are vetted in main**               | A decryptable `.diffbroconf` is still a file off disk. `vettedConfig` caps the trust list, the snippet bundle (`SNIPPET_LIMITS`) **and the saved-diff bundle** (`VAULT_LIMITS` — 5000 diffs, 512-byte names, 20 tags each) before the renderer is handed anything to re-encrypt, so a crafted backup cannot drive an unbounded loop of `vault:encrypt` calls                                                                                                                                                                                    | `src/Modules/Sharing` (`Infrastructure/Archive/vettedConfig.ts`, `Domain/SnippetBundle/snippetLimits.ts`, `Domain/Archive/vaultLimits.ts`)                   |
| **A CLI-named write path is validated in main**       | Main holds the destination `diffbro backup <path>` supplied, from the launch argv, and spends it on one write; `config:backupTo` takes only the bundle and the passphrase (at least 8 characters, checked in main), so the renderer cannot name the file. `checkDestination` refuses a network (UNC) path, a directory, a missing parent, an existing file, and anything resolving inside the app's own data directory, before a byte is written; the renderer never sees the sealed blob                                                       | `src/Modules/Sharing` (`BackupConfigToChannel.ts`), `src/Modules/Backup` (`checkDestination`, `zipArchive`)                                                  |
| **Backup deletion by age, never by name**             | `backup:prune` is the only handler that DELETES. It takes an age in days that must be one of the two the app offers (`PRUNE_DAYS`), never a path or a filename, so the renderer cannot name a file to remove; every candidate comes from the backup folder's own listing, which yields only names that parse as one of ours, so anything else sharing the folder is untouched                                                                                                                                                                   | `src/Modules/Backup` (`PruneBackupsChannel`, `RollingBackupService`)                                                                                         |
| **The mail hand-off supplies no URL and no path**     | `mail:handoff` takes fingerprints and text. Main resolves the addresses from the trust store, BUILDS the `mailto:` (`buildMailto`), and re-checks it with `isSafeMailtoUrl` before `shell.openExternal` — `mailto:` only, and an `attach`/`attachment` parameter is refused rather than ignored. The file it copies and reveals is the path it just sealed, never one round-tripped through the renderer                                                                                                                                        | `src/Modules/Mail` (`MailHandoffService`, `buildMailto`, `isValidEmail`), `src/App/MainProcess/Mail/` (`mailLent.ts`, `isSafeMailtoUrl.ts`)                  |
| **Copy as file takes bytes, never a path**            | `clipboard:writeFile` receives content and a DISPLAY NAME. Main slugs the name flat (so `../../.ssh/config` cannot traverse), stages it in a `0o700` directory, and puts that path on the clipboard. The renderer cannot name a file to stage, read one back, or learn the staging directory; staged copies are pruned at 30 minutes and swept on quit **and** on next launch                                                                                                                                                                   | `src/Modules/Clipboard`: `CopyAsFileChannel`, `StageDirectoryGateway`, `FileCopyService`                                                                     |
| **The merge write takes TEXT, never a path**          | `merge:write` writes over a file the user already had, and can only write the row the view has open — the `$MERGED` path main was launched with, or a row of the conflicts list main built. The renderer sends the resolved text; there is no argument for a filename. With no merge launch in progress the handler writes nothing at all, and one launch permits one write                                                                                                                                                                     | `src/Modules/Merge` (`SaveMergeChannel.ts`, `MergeRunService`)                                                                                               |
| **A conflicted file is named by INDEX**               | `merge:take` and `merge:open` address a row by its position in the list main enumerated, never by path — a row carries only a display name and a directory label. Main recomputes the path from the repository root, and re-verifies it against `git diff --diff-filter=U` at WRITE time, so a row that stopped being unmerged since the dialog opened fails closed. `merge:list` returns rows; `merge:endWalk` forgets them                                                                                                                    | `src/Modules/Merge` (`ConflictWalkService`, `ConflictAnswerService`)                                                                                         |
| **The tray settings are booleans**                    | `tray:supported`, `app:startAtLogin` and `app:setStartAtLogin` take and return nothing but booleans. The login item registers `process.execPath` — main's own — with a fixed `--hidden` argument; the renderer never supplies an executable, an argument or a registry key, and there is no handler that would accept one                                                                                                                                                                                                                       | `src/Modules/Tray` (`trayChannels.ts`), `src/App/MainProcess/Tray/setStartAtLogin.ts`                                                                        |
| **A stored address cannot become a header**           | `share:setTrustedEmail` refuses anything carrying CR/LF, a comma, a semicolon, angle brackets or whitespace, **before it reaches disk** — otherwise a stored address would inject a second header into the hand-off URL. A restored backup's `email` field is dropped if it fails the same check                                                                                                                                                                                                                                                | `src/Modules/Sharing` (`TrustedEmailChannel.ts`, `vettedConfig.ts`), `src/Modules/Mail` (`isValidEmail`)                                                     |
| **The Claude switch is signed in main**               | `claude:setConnection` takes booleans only; main signs them with a key derived from the vault key and writes the grant. `inbox:list` returns summaries, `inbox:read` / `inbox:discard` take an id that must match the proposal-id pattern, so no path is named. The windowless `diffbro mcp` process reads the grant on every request and never writes the library                                                                                                                                                                              | `src/Modules/Claude` (`signGrant.ts`, `verifyGrant.ts`, `InboxReadChannel.ts`), `src/Modules/Vault` (`ProposalInboxGateway`)                                 |
| **The LAN channels carry names, never addresses**     | `lan:state` returns settings and peers as fingerprints and names; `lan:update` takes only `isEnabled`, `isVisible`, `hasPopups` (booleans) and `name` (a string, cut to 64 characters), and drops any other key. Addresses and ports stay in main's peer table, and the sockets live only in `src/Modules/LAN/Infrastructure/` (lint-enforced)                                                                                                                                                                                                  | `UpdateSharingChannel.ts`, `SharingService.ts`                                                                                                               |
| **No injection sinks**                                | `v-html`, `eval`, `new Function`, `innerHTML` are ESLint-banned, and Zod runs jitless so no schema compiles a parser with `new Function`                                                                                                                                                                                                                                                                                                                                                                                                        | `eslint.config.ts`, `eslint-rules/config/`, `src/Shared/Kernel/z.ts`                                                                                         |
| **Capture rect clamped**                              | `image:capture` / `image:appendSlice` screenshot only a region clamped inside the window's own content, never a forged or unbounded one; a stitched export is capped in height so a renderer-driven loop can't exhaust memory, and the bitmap stays in main                                                                                                                                                                                                                                                                                     | `src/Modules/ImageExport` (`captureArea.ts`, `stitchBitmaps.ts`, `maxStitchHeight.ts`)                                                                       |

**One surface worth naming.** Electron cannot put a shell-paste-able file on the
Windows clipboard, as far as anyone has proven: Electron 43's
`clipboard.writeBuffer` was not additive (each call REPLACED the whole clipboard,
so the descriptor pair could never coexist) and the predefined `CF_HDROP` has no
name to register, so writing a buffer under that name minted a private format
only Diff Bro could see. Electron 44's `text/uri-list` mapping to `CF_HDROP` is
untested here. So on Windows the copy shells out to
`powershell.exe … SetFileDropList`, which writes the genuine `CF_HDROP` the shell
reads. This is a fenced subprocess (hard rule 7): the staged path is computed in
MAIN and passed by ENVIRONMENT variable (`DIFFBRO_CLIP_PATH`), never interpolated
into the script, so nothing the renderer supplied reaches a command string; the
script itself is a constant `-EncodedCommand`. It opens no socket (rule 1 intact)
and the staged file keeps its `0o700` staging + 30-minute + quit/launch sweep. A
secret snippet still refuses Copy as file outright.

The renderer **cannot**: read a file by path it made up, obtain a private key,
evaluate a spreadsheet formula, or make a network request. Each of those is
either impossible (no API for it) or actively cancelled.

---

## Representative flows

### 1. Opening a file to diff (incl. `.xlsx`)

The renderer never handles a filesystem path it could forge — main resolves the
path from a real dialog/drop, records it in an allowlist, then reads it.

```mermaid
sequenceDiagram
  autonumber
  participant R as Renderer (sandbox)
  participant P as Preload (window.api)
  participant M as Main (Comparison)
  participant D as Disk

  R->>P: window.api.pickComparedFile({ side: 'left' })
  P->>M: invoke('file:open', { side: 'left' })
  M->>M: parse request · showOpenDialog → allow(path)
  M->>D: read bytes (size-capped per file type)
  alt looks like .xlsx (PK zip magic)
    M->>M: Spreadsheet reader — bomb caps, formulas captured not evaluated, reject DOCTYPE
    M-->>R: { ok:true, value:{ kind:'spreadsheet', sheets } } or { ok:false, error }
  else text
    M->>M: detect encoding, decode
    M-->>R: { ok:true, value:{ name, content } } or { ok:false, error:'binary' }
  end
  Note over R: renderer received data only — never a raw path primitive
```

### 2. Vault crypto — the key never leaves main

Saved diffs are encrypted, but the renderer only ever sees ciphertext. The key
is unlocked from the OS keychain inside main and never crosses the bridge.

```mermaid
sequenceDiagram
  autonumber
  participant R as Renderer
  participant M as Main (Vault module)
  participant K as OS keychain (safeStorage)

  R->>M: invoke('vault:encrypt', { plaintext, aad })
  M->>K: unlock the per-install vault key
  M->>M: AES-256-GCM (metadata bound as AAD)
  M-->>R: { ok:true, value:{ iv, data } }
  Note over R,M: only ciphertext returns — there is no IPC channel that hands back key material
```

### 3. Local error logging (this feature)

Uncaught errors are written to a **local, daily-rotated** file so you can paste
it into a bug report. Nothing is transmitted — that would violate the offline
guarantee. The renderer forwards a small record; main does all the fs work.

```mermaid
sequenceDiagram
  autonumber
  participant R as Renderer (error store)
  participant M as Main (ErrorLog)
  participant D as Log dir (configurable)

  Note over R: window.onerror / unhandledrejection / Vue errorHandler
  R->>M: invoke('log:error', { message, stack, context })
  M->>M: add app version+platform, anonymise (redactSensitive)
  M->>M: format entry, cap the day's file, pick diffbro-YYYY-MM-DD.log
  M->>D: append (prune files older than 7 days)
  Note over M,D: LOCAL ONLY — never sent anywhere
  R->>M: (from the dialog) log:read → copy to clipboard, or reportIssue → open GitHub in OS browser
```

Even the "Report on GitHub" action doesn't send anything from the app: it hands
the issue URL to the OS browser (the only outward link) and you submit the form
yourself. `buildIssueUrl.ts` (`src/App/MainProcess/AppMenu/`) owns the **origin
and path**; the renderer may pass an error message for the prefilled title,
never a URL. That message is anonymised by the same `redactSensitive` rules, capped at 120 characters and encoded with
`URLSearchParams`, so it cannot bolt on a `labels=`/`assignees=` parameter or a
fragment. The confirmation dialog shows the address and the prefilled title
before anything opens.

#### Anonymisation happens on the way in

The log is the one artifact a user is invited to copy out, and its directory is
user-chosen — it can be a synced folder. So `redactSensitive`
(`src/App/MainProcess/ErrorLog/`) scrubs an entry
**before it is written**, not when it is read: nothing sensitive reaches the file
in the first place. It replaces

| in the entry                                                                | becomes                                                          |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| the home dir                                                                | `~`                                                              |
| another account's home (`/Users/x`, `/home/x`, `C:\Users\x`)                | `<user>`                                                         |
| a UNC host and share                                                        | `\\<host>\<share>`                                               |
| a path to a document the app opens                                          | `~/…/<file>.xlsx` — extension kept, name and directories dropped |
| a URL's path, query and fragment                                            | `https://host/<path>`                                            |
| an email address / IPv4 address                                             | `<email>` / `<ip>`                                               |
| a 32+ char hex or 40+ char base64 run (fingerprints, digests, wrapped keys) | `<hex:64>` / `<b64:44>`                                          |

Source paths in a stack trace are deliberately left alone (`.js`, `.ts`, `.vue`,
… are not document extensions), so a trace stays readable. Two limits are worth
knowing: base64 containing `/` is only partly caught, and a parser error that
interpolates **file content** into its message cannot be detected by shape — the
field caps in `formatLogEntry.ts` bound it, and the user still reads the log before
pasting it.

---

## Why the renderer is untrusted

A diff tool opens files from anywhere and, in future, renders rich content
(Mermaid, spreadsheets). Any of that could carry a payload that executes in the
renderer. By assuming that has already happened, the boundary above means the
worst a compromised renderer can do is misbehave **inside its sandbox** — it
still can't reach your keys, your unrelated files, or the network. That is the
whole point of keeping every privileged capability behind a small, validated set
of IPC channels.
