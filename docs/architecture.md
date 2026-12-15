# Architecture

Three processes with a hard trust boundary: the **renderer** is sandboxed and
never touches Node or Electron; everything privileged (filesystem, dialogs,
crypto, keys) lives in **main**; the **preload** exposes `window.api`, one
method per typed IPC channel, between them.

```mermaid
flowchart TB
    subgraph R["Renderer — App/RendererProcess + Modules/*/Renderer (sandboxed: no Node, no Electron)"]
        ui["UI<br/>DiffViewer · Saved diffs · Snippets · Tools dialogs"]
        cmds["Command registry<br/>action → (stores) ⇒ effect"]
        stores["Module stores<br/>made by each module's factory, created once by the shell"]
        adapters["Adapter registry<br/>file → { kind, … } comparable"]
        ui --> cmds --> stores --> adapters
    end

    subgraph PR["Preload — App/WindowApi"]
        api["window.api<br/>one method per channel, built from the modules' contracts"]
    end

    subgraph M["Main — App/MainProcess + Modules/* (all privileged work)"]
        ipc["registerChannels<br/>every request parsed by its channel's schema"]
        killswitch["Network kill switch<br/>cancels every non-local request"]
        fileio["File access<br/>dialogs · reads · binary/size/encoding checks"]
        vaultkey["Vault crypto<br/>AES-256-GCM · key via OS keychain"]
        sealing["Identity + sealing<br/>Ed25519 sign · X25519 + AES-256-GCM seal"]
        cfg["Config + snippet + text-tool crypto<br/>passphrase (scrypt) AES-256-GCM"]
        quicklook["Quick look-up<br/>global shortcut · hardened 2nd BrowserWindow"]
    end

    disk[("Local files &<br/>userData")]

    stores <-->|"invoke / events"| api
    api <--> ipc
    ipc --> fileio
    ipc --> vaultkey
    ipc --> sealing
    ipc --> cfg
    ipc --> quicklook
    fileio --> disk
    sealing --> disk
    vaultkey --> disk
```

### Rules encoded in that picture

- **All file access and crypto happen in main.** The renderer only calls
  `window.api`; keys never cross the IPC boundary.
- **Every channel is typed and validated in main.** A channel is a
  `defineChannel` with a Zod request and a `Result` response, defined once in
  its module's `Contract/`. Main parses the request before the handler runs;
  the preload forwards it untouched.
- **Adapters decouple formats from viewers.** Everything is normalized into a
  comparable (`{ kind, … }`); a new format is a `ComparisonAdapter` in the
  registry, never a special case in `DiffViewer`.
- **The network kill switch keeps the app off the internet** — every request that
  isn't `file://` / `devtools://` / `blob:` / `data:` (or the Vite dev server in
  dev mode) is cancelled at the session level.
- **The one exception is fenced in `src/Modules/LAN/Infrastructure/`.** Sharing on the local
  network opens an mDNS socket and one TCP listener there and nowhere else
  (`net` and `dgram` are lint-banned outside it, HTTP and TLS everywhere), bound
  to private interface addresses only. What travels is a public key or the
  same sealed envelope a `.diffbro` file carries.
- **The quick look-up is a second, equally-hardened window.** A global shortcut
  summons a frameless floating launcher (its own renderer entry) to search
  snippets and saved diffs without raising the main window. It is built with the
  same `hardenedPreferences` and `denyNavigation` as the main window (sandbox,
  `contextIsolation`, window-open deny, `will-navigate`); the session-level
  kill switch and permission handler already cover it, and it decrypts through
  the same `window.api` — key material never reaches it. On macOS and Windows
  the window is the full card plus a gutter and lets the pointer through round
  the card; on Linux it is resized to the card (`launcherRoute.ts`).

### Directory map

`src/` holds three folders. dependency-cruiser fails the build on an import the
rules in [standards.md](standards.md#how-the-source-is-put-together) do not
allow.

- `src/Modules/<Name>/` — a feature across every process, in up to five layers:
  - `Domain/` — pure functions and value objects, no I/O;
  - `Contract/` — Zod schemas and channels;
  - `Application/` — services that drive the Domain through ports;
  - `Infrastructure/` — gateways that implement the ports, and the routes that
    answer the channels;
  - `Renderer/` — the store factory, components and their `Styles/`.

  `index.ts` is the module's main-side surface and `renderer.ts` its
  renderer-side one. A module never imports another module, `App` or Electron.

  | module                                        | what it owns                                                                                                                      |
  | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
  | `Comparison`                                  | reading files (provenance allowlist, size and encoding checks), the streamed diff, adapters, viewers, diagrams, lockfiles, export |
  | `Spreadsheet`                                 | the `.xlsx` reader (bomb caps, formulas captured not evaluated, DOCTYPE rejected), CSV, grid alignment, the change register       |
  | `Vault`                                       | the storage folder, the file-backed stores, the vault key and its cipher                                                          |
  | `Sharing`                                     | identity, trusted keys, sealing, key text and rotation, snippet export, vetting a restored config                                 |
  | `Backup`                                      | the encrypted config archive, rolling backups and restore                                                                         |
  | `LAN`                                         | sharing on the local network: discovery, pairing, sending and receiving, the only sockets                                         |
  | `Mail`                                        | the mail hand-off: building the `mailto:`                                                                                         |
  | `Links`                                       | opening a Claude link or a URL snippet's link, after a check and a confirmation                                                   |
  | `Clipboard`                                   | text copy, and Copy as file through a staged file                                                                                 |
  | `Claude`                                      | the Claude connection: the grant, the MCP server, the proposal inbox, Connect                                                     |
  | `Runner`                                      | running a snippet: the program choice, the run, its output                                                                        |
  | `Merge`                                       | git's difftool and mergetool: the conflicts list, the three-way view, the write back                                              |
  | `Cli`                                         | the `diffbro` command and its shim                                                                                                |
  | `Snippets`                                    | the snippet library, its document, tags, files                                                                                    |
  | `TextTools`                                   | the Tools panel: one concern per tool, plus text encrypt and decrypt                                                              |
  | `ImageExport`                                 | capturing and stitching a comparison as an image                                                                                  |
  | `QuickLook`                                   | the launcher window's search and shelf                                                                                            |
  | `Onboarding`                                  | tours, release cards and daily tips                                                                                               |
  | `Settings`                                    | themes, fonts and the settings panes                                                                                              |
  | `Tabs`                                        | the tab strip and session restore                                                                                                 |
  | `AppMenu`, `ErrorLog`, `Presentation`, `Tray` | the shell's own channels: menu actions, the local error log, full screen, the tray and login item                                 |

- `src/App/` — the shell, the one place that imports several modules. Each of
  its three folders is grouped into concern folders named after the module they
  serve (`Vault/`, `QuickLook/`) or a shell concern (`Boot/`, `Window/`,
  `Security/`); no folder holds more than 40 files directly.
  - `MainProcess/` — Electron's main process. `main.ts` boots it,
    `composeMain.ts` builds every module's routes from the ports the concern
    folders lend (`Vault/vault.ts`, `Mail/mailLent.ts`, the `*PortsOf.ts`
    files), and `startModules.ts` is the one file that touches `ipcMain`.
    `Security/` holds the kill switch, the hardened web preferences and the
    navigation block; `Window/`, `AppMenu/`, `Tray/` and `QuickLook/` hold the
    windows, menus and tray. `Legacy/` keeps the `LegacyMain` seam the frozen
    suites drive the modules through.
  - `WindowApi/` — the preload. `index.ts` is its one touch of Electron
    (`contextBridge`, `ipcRenderer`); `composePreload.ts` turns every channel in
    `Channel/channels.ts` into a `window.api` method, and `composeWindowApi.ts`
    adds the `legacy*Api` adapters that keep older renderer shapes.
  - `RendererProcess/` — the Vue app: `index.html` and `quicklook.html`, their
    entries `main.ts` and `quicklook.ts`, and `App.vue`. The concern folders
    create each module's store once (`Mail/useEmailStore.ts`), hand it its
    typed client and ports, and hold what no module owns: the command registry
    (`Command/`), the in-app menu (`AppMenu/`), the UI store (`Window/`), the
    settings store (`Settings/`), the error store (`ErrorLog/`), persistence
    (`Persistence/`) and the adapter list (`Comparison/adapterFor.ts`).
- `src/Shared/` — `Kernel/` (`Result`, `DomainError`, `KeyMaterial`, the
  jitless `z`), `Ports/` (interfaces two modules need), `Ipc/` (`defineChannel`,
  `resultSchema`, `route`, `registerChannels`, `channelApi`), `I18n/` (the
  catalogue, read by both processes) and `Ui/` (the design system:
  `GlobalStyles/`, `DialogShell`, `AppIcon` and the shared components).
- `docs/` — this file, plus [security.md](security.md),
  [ipc-security.md](ipc-security.md) and [packaging.md](packaging.md).
- `tests/` — mirrors `src/` (`tests/App`, `tests/Modules`, `tests/Shared`), plus
  `tests/Characterisation/<Name>` (the frozen boundary suites), `tests/scripts`
  and `tests/eslint-rules`.
