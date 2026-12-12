# Architecture

Three processes with a hard trust boundary: the **renderer** is sandboxed and
never touches Node or Electron; everything privileged (filesystem, dialogs,
crypto, keys) lives in **main**; the **preload** exposes only a small, validated
`window.api` IPC surface between them.

```mermaid
flowchart TB
    subgraph R["Renderer — Vue 3 (sandboxed: no Node, no Electron)"]
        ui["UI<br/>DiffViewer · Saved diffs · Snippets · Tools dialogs"]
        cmds["Command registry<br/>action → (stores) ⇒ effect"]
        slices["Feature slices<br/>share · paste · imageExport · configBackup"]
        stores["Core stores<br/>diff · vault · snippets · settings · tabs · ui"]
        adapters["Adapter registry<br/>text → { kind, … } comparable"]
        ui --> cmds --> slices --> stores --> adapters
        cmds --> stores
    end

    subgraph PR["Preload — contextBridge"]
        api["window.api<br/>small validated IPC surface"]
    end

    subgraph M["Main — Node (all privileged work)"]
        killswitch["Network kill-switch<br/>cancels every non-local request"]
        fileio["File access<br/>dialogs · reads · binary/size/encoding checks"]
        vaultkey["Vault crypto<br/>AES-256-GCM · key via OS keychain"]
        sealing["Identity + sealing<br/>Ed25519 sign · X25519 + AES-256-GCM seal"]
        cfg["Config + snippet + text-tool crypto<br/>passphrase (scrypt) AES-256-GCM"]
        quicklook["Quick look-up<br/>global shortcut · hardened 2nd BrowserWindow"]
    end

    disk[("Local files &<br/>userData")]

    stores <-->|"invoke / events"| api
    api <--> fileio
    api <--> vaultkey
    api <--> sealing
    api <--> cfg
    fileio --> disk
    sealing --> disk
    vaultkey --> disk
    api <--> quicklook
```

### Rules encoded in that picture

- **All file access and crypto happen in main.** The renderer only calls the
  small `window.api` surface; keys never cross the IPC boundary.
- **Adapters decouple formats from viewers.** Everything is normalized into a
  comparable (`{ kind, … }`); new formats plug into the registry without
  touching `DiffViewer`.
- **The network kill-switch keeps the app off the internet** — every request that
  isn't `file://` / `devtools://` / `blob:` / `data:` (or the Vite dev server in
  dev mode) is cancelled at the session level.
- **The one exception is fenced in `src/Modules/LAN/Infrastructure/`.** Sharing on the local
  network opens an mDNS socket and one TCP listener there and nowhere else
  (`net` and `dgram` are lint-banned outside it, HTTP and TLS everywhere), bound
  to private interface addresses only. What travels is a public key or the
  same sealed envelope a `.diffbro` file carries.
- **The quick look-up is a second, equally-hardened window.** A global shortcut
  summons a frameless floating launcher (its own renderer entry) to search
  snippets and saved diffs without raising the main window. It re-declares every
  per-window guard (sandbox, `contextIsolation`, window-open deny, `will-navigate`);
  the session-level kill-switch and permission handler already cover it, and it
  decrypts through the same `window.api` — key material never reaches it.

### Directory map

- `src/main` — Electron main: window, menu, file dialogs + reads (binary/size
  detection, `chardet`/`iconv-lite` encoding), `src/Modules/Vault` (the
  configurable storage folder and file-backed stores where diffs/snippets/keys
  live, so they survive a reinstall; the vault key and its cipher; it also
  reads the renderer's plaintext `settings.json` for the few limits main
  enforces, like the large-file threshold; `vault.js` and `appData.js` lend it
  Electron), and the pure, unit-tested crypto cores: `src/Modules/Sharing`
  (sealed diff sharing, key text and rotation, snippet export), `src/Modules/Backup` (`ConfigArchiveService`, config backup). The Tools encrypt/decrypt
  core is `src/Modules/TextTools/Application/TextCryptService.ts`, behind the
  module's channels. `share.js` is the thin Electron glue. The streamed
  comparison follows the same split: `lineIndexCore.js` (chunked line scanning +
  digests), `lineIndex.js` (the index and its windowed reads), `hashDiff.js`
  (alignment over digests) and `streamWindow.js` (range policy) are pure and
  unit-tested; `streamedDiff.js` is the IPC glue. Sharing on the local network
  is `src/Modules/LAN`:
  - `Domain`: frame headers and their caps, the peer table, rate limits,
    settings and what may be sent;
  - `Application`: the sharing session, pairing (both sides of adding someone),
    sending and receiving, and the signed stopped-sharing notice;
  - `Infrastructure`: the only sockets (`listenOnPrivate.ts`, `connectTo.ts`,
    `openDiscovery.ts`), the DNS-SD codec, the pairing codes and the files;
  - `src/main/lan/lanIpc.js` only lends Sharing's identity, trust store and
    sealing until Sharing converts.
- `src/preload` — the `contextBridge` `window.api`.
- `src/renderer` — the Vue app. `stores/` is the CORE (the live comparison, the
  vault, snippets, settings, tabs, and `uiStore` for dialog chrome);
  `features/<name>/` are vertical slices that own their state, components and
  commands together and are reachable only through their `index.js`;
  `utils/commands.js` is the one registry every menu, shortcut and palette entry
  dispatches through. Plus `adapters/`, shared `components/`, and pure `utils/`
  (`textFormats`, `sqlFormat`, `base64`, `detectLanguage`).
  A slice may read the core; **the core may not import a slice** — see the four
  rules in [standards.md](standards.md#how-a-feature-is-put-together), which
  `scripts/check-architecture.mjs` and the ESLint layering rules enforce. The
  slices are `share`, `email`, `imageExport`, `configBackup`, `pasteToCompare`,
  `lan` (sharing on the local network: the Network page, pairing, the item
  dialog, the bell) and `onboarding` (the first-run tour: its overlay measures a `data-tour`
  target at run time, and its step commands dispatch from
  `composables/useTourCommands.js` — reaching the registry from inside the slice
  would close a cycle back through its own `index.js`).
- `docs/` — this file, plus [security.md](security.md) and
  [packaging.md](packaging.md).
- `tests/` — mirrors `src/` (`tests/main`, `tests/renderer/{stores,features,utils,adapters,composables}`, `tests/scripts`).
