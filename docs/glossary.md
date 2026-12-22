# DiffBro — glossary

Plain-language definitions of the terms and abbreviations used across the code,
comments, and the other docs. Grouped by area. If an entry names a file, that's
where the concept lives in this repo.

## Electron & process model

- **Main process** — the trusted Node.js process. Has `fs`, `crypto`, dialogs,
  and the OS keychain. All privileged work happens here: the shell in
  `src/App/MainProcess/` and each module's `Application/` and
  `Infrastructure/`.
- **Renderer process** — the sandboxed UI process (Chromium + Vue). No Node, no
  `fs`, no network. Treated as untrusted (`src/App/RendererProcess/`,
  `src/Modules/*/Renderer/`, `src/Shared/Ui/`).
- **Preload** — Electron's name for the script that runs in a window before its
  page, with a bridge to main; here it builds `window.api`, the _only_ channel
  to main. The code is `src/App/WindowApi/`; "preload" survives only where
  Electron names it (`webPreferences.preload`, `tsconfig.preload.json`, the build
  entry).
- **MainProcess** — `src/App/MainProcess/`: the shell's main-process half.
  Boots the app, builds every module's routes from the ports it lends them, and
  holds the windows, menus, tray and security fences.
- **WindowApi** — `src/App/WindowApi/`, and the type of the `window.api` it
  builds: one method per channel, plus adapters that keep older shapes.
- **RendererProcess** — `src/App/RendererProcess/`: the Vue app's shell. Its
  pages and entries, the command registry, the in-app menu, and the code that
  creates each module's store once and hands it its ports.
- **Module** — one feature across every process, in `src/Modules/<Name>/`, in
  up to five layers (`Domain`, `Contract`, `Application`, `Infrastructure`,
  `Renderer`). A module never imports another module or `App`.
- **Surface** — the one file of a module that code outside it may import:
  `index.ts` for main, `renderer.ts` for the renderer.
- **Port** — an interface a module needs something outside it to implement,
  such as `Persistence` (`src/Shared/Ports/`); `App` passes the implementation
  in.
- **IPC** — _Inter-Process Communication._ Named message channels the two
  processes talk over: `ipcMain.handle` in main (`startModules.ts`),
  `ipcRenderer.invoke` in the preload (`src/App/WindowApi/index.ts`). See
  [ipc-security.md](ipc-security.md).
- **Channel** — one IPC request and its answer, defined once with
  `defineChannel` in a module's `Contract/`: a name, a Zod schema for the
  request and a `Result` schema for the answer (`src/Shared/Ipc/`).
- **Result** — what a channel answers: `{ ok: true, value }` or
  `{ ok: false, error }` (`src/Shared/Kernel/Result.ts`).
- **contextIsolation** — Electron setting that keeps the preload's and page's
  JavaScript worlds separate, so a page can't reach Electron internals.
- **sandbox** — OS-level process sandbox for the renderer; blocks direct system
  access even if the page is compromised.
- **contextBridge** — the Electron API the preload uses to expose a safe,
  frozen `window.api` object to the page.

## Library rows

- **Type icon** — what a saved diff or snippet leads with wherever it is listed:
  one icon per family of language or format, in a hued well
  (`src/Shared/Ui/Row/rowKind.ts`).
- **Kind** — the short word on a row's second line naming its language or
  format ("Claude prompt", "Spreadsheet").
- **Pinned** — a saved diff or snippet the reader starred: it leads its list, on
  Home, in the Diffs and Snippets panels and on the Quick Look shelf. The act is
  Pin and Unpin; the star is its mark, and the stored field is still `favorite`.
- **Shelf** — Quick Look with nothing typed: Pinned, the three edited last, the
  tools used last, then the rest of the library and every tool, each folded
  (`src/Modules/QuickLook/Domain/shelfRows.ts`).
- **Compact** — Quick Look summoned as its search field alone, growing to fit
  what typing finds (Settings ▸ Quick look-up ▸ Start compact, on by default).

## Text tools

- **Text selection** — a whole text with the start and end of what is selected
  in it. Every formatting-toolbar action takes one and answers a new one
  (`src/Modules/TextTools/Domain/Toolbar/TextSelection.ts`).

## Security

- **CSP** — _Content Security Policy._ A page-level allowlist (`connect-src
'self'`, `object-src 'none'`) that blocks outbound requests and plugins — the
  second layer behind the network kill switch.
- **Kill switch** — `webRequest.onBeforeRequest` handler that cancels every
  network request that isn't `file:`/`blob:`/`data:`
  (`src/App/MainProcess/Security/installNetworkKillSwitch.ts`).
- **safeStorage** — Electron's OS-backed secret store (Keychain on macOS, DPAPI
  on Windows, libsecret on Linux). Encrypts keys at rest.
- **DPAPI** — _Data Protection API_, the Windows secret-encryption service
  `safeStorage` uses.
- **XXE** — _XML External Entity_ attack: a crafted XML `DOCTYPE` that reads
  local files or expands recursively ("billion laughs"). Rejected outright by
  the `.xlsx` reader.
- **ReDoS** — _Regular-expression Denial of Service_: a pattern that takes
  exponential time on crafted input. Why the diff-search regex is length- and
  complexity-limited, and one of the SheetJS CVEs we avoided.
- **Prototype pollution** — an attack that writes to `Object.prototype` via
  attacker-controlled keys (`__proto__`), poisoning every object. The `.xlsx`
  reader uses `Map`/`Object.create(null)` to prevent it.
- **Decompression bomb** — a tiny archive that inflates to something enormous.
  The `.xlsx` reader caps input, per-entry, total, and ratio.
- **Provenance allowlist** — main only reads a file path the user actually
  chose (dialog or real drop); a path the renderer invents is refused
  (`ReadGateService` in `src/Modules/Comparison`).

## Cryptography (sharing & vault)

- **AES-256-GCM** — the symmetric cipher used for saved diffs and shared files.
  _GCM_ (Galois/Counter Mode) is authenticated: tampering fails the tag.
- **AAD** — _Additional Authenticated Data._ Bytes covered by the GCM tag but
  not encrypted (e.g. an entry's metadata), so editing them voids the entry.
- **Ed25519** — the elliptic-curve signature scheme; a shared file is _signed_
  by the sender.
- **X25519** — the elliptic-curve key-agreement scheme; used for **ECDH**.
- **ECDH** — _Elliptic-Curve Diffie–Hellman_, deriving a shared secret between
  sender and recipient without transmitting a key.
- **HKDF** — _HMAC-based Key Derivation Function_, turns the ECDH secret (plus a
  random salt) into the actual AES key.
- **Sign-then-encrypt** — the sealing order: sign the payload, then encrypt, so
  the ciphertext reveals nothing and only the addressed recipient can open it
  (`src/Modules/Sharing`).
- **Fingerprint** — a short hash of a public key, recomputed on import to
  identify a trusted peer.

## File formats & parsing

- **Adapter** — a small module turning a raw file into a `{ kind, … }`
  **comparable** the viewer understands
  (`src/Modules/Comparison/Domain/Adapter/`, listed in
  `src/App/RendererProcess/Comparison/adapterFor.ts`).
- **Comparable** — the normalized shape a viewer renders: `{ kind:'text', … }`
  or `{ kind:'spreadsheet', … }`.
- **OOXML** — _Office Open XML_, the `.xlsx`/`.docx` format: a ZIP archive of
  XML parts.
- **SAX** — _Simple API for XML_, a streaming parser that fires events per tag
  instead of building a whole DOM tree (the `saxen` library).
- **DEFLATE** — the compression algorithm inside ZIP (the `fflate` library).
- **Shared strings** — an `.xlsx` de-duplicated text table (`sharedStrings.xml`)
  that cells reference by index.
- **LCS** — _Longest Common Subsequence_, the classic diff algorithm; used to
  align spreadsheet rows by default and to build the copy-as-patch output.
- **Lockfile** — the file a package manager writes to pin the exact version of
  every dependency actually installed (`package-lock.json`, `pnpm-lock.yaml`,
  `yarn.lock`, `go.sum`, `composer.lock`). Diff Bro reads five of them as
  dependency SETS rather than as text (`src/Modules/Comparison/Domain/Lockfile/`).
- **Direct vs transitive** — a direct (or "asked for") dependency is one the
  project's own manifest names; a transitive one was pulled in by something else.
  Only some lockfile formats record the difference, and the ones that do not say
  so rather than guessing.
- **Key column** — a column whose value names a row, so the two sides pair by
  identity rather than by position or whole-row contents; several together make
  a **composite key** (an account plus a cost centre). Chosen per sheet in the
  grid's Match-rows panel and applied by `matchRowsByKey` (`src/Modules/Spreadsheet/Domain`). It is what
  lets the same export, sorted differently, read as the figures that moved.
- **Header row** — the row whose labels name the columns. Found by scanning the
  first few rows (`headerPairing`, `src/Modules/Spreadsheet/Domain`), because an exported pack opens with a title
  and a date before it; without one, columns pair by position.
- **Monaco** — the VS Code editor component, used for the text diff view.
- **Mermaid** — the text-to-diagram library used to render `mermaid` snippets.

## Packaging & distribution

- **NSIS** — _Nullsoft Scriptable Install System_, the Windows `.exe` installer
  electron-builder produces.
- **DMG** — the macOS disk-image install format.
- **AppImage / .deb** — the two Linux distribution formats built.
- **Notarization** — Apple's malware-scan step that clears the Gatekeeper
  warning on macOS.
- **SmartScreen** — Windows' reputation check that warns on unsigned installers.
- **Chocolatey (choco)** — a Windows package manager (a Homebrew equivalent);
  see [packaging.md](packaging.md) for release notes.

## Project conventions

- **Band / band-row** — a full-width horizontal strip that vertically centres
  its content with flexbox and shares a height with its peers, so nothing
  drifts (`src/Shared/Ui/GlobalStyles/ui.css`).
- **Token** — a design-system variable (color, radius, type size, spacing) in
  `src/Shared/Ui/GlobalStyles/tokens.css` / `themes.css`; hardcoded literals are rejected by
  `scripts/checkStyleTokens.ts`.
- **Vault** — the encrypted local store of saved diffs.
- **Sealing** — producing a shareable, signed-and-encrypted `.diffbro` file.
- **Comparable kind** — `text` vs `spreadsheet`; the content router picks the
  viewer from it.
- **Pane label** — the file name at the top right of each side of a
  comparison; clicking it replaces that side. Split views name each half,
  single-column views show both names together
  (`src/Modules/Comparison/Renderer/Components/PaneLabels.vue`).
- **System theme** — the default theme choice. It shows Light or Dark to match
  the OS and follows it live; a named theme or Toggle Light/Dark replaces it.
  It's a choice, not a palette, so it isn't one of the 20 in `THEMES` and is
  never a day's rotation (`SYSTEM_TILE`, `src/Modules/Settings/Domain/Theme/`).
- **Tour** — a short walk-through the user does on sample content. Each step
  names one action and advances only when it is performed; only Skip ends a
  tour. A tour is data, `{ id, introducedIn, steps }`, with its seen state kept
  per id (`src/Modules/Onboarding/Domain/Tour/tours.ts`).
- **Coach mark** — a tour step's card beside the control it rings. It never
  dims or blocks the window, and hides while its target is off screen or
  covered.
- **Target ring** — the accent keyline drawn around the control a coach mark
  or a tip's Show me points at. The pointer passes through it.
- **Zone step** — a step whose target is an area rather than a control (the
  right pane a snippet is dropped on). Ringed dashed, with its mark inside it.
- **Release card** — the bottom-right card that offers a release's own tour
  once, after an update. Never on a fresh install.
- **Daily tip** — the "Did you know?" card at the top right, one a day, the
  first time the window comes to the front on a new local date. It waits for
  tours, cards and dialogs. Knew this already drops it for good; **Show me**
  rings the control it means (`src/Modules/Onboarding/Domain/Tip/tips.ts`).

## Editing session

From clicking into a saved snippet until leaving edit mode. Autosave writes
every five seconds within it, but History keeps one version per session — the
text as it was when the session began — so the 20-version cap is not spent on
keystrokes. A manual Save still keeps a version, as before.

## Union view

The Mermaid comparison renders **one** diagram carrying both revisions rather
than two side by side. Two independent renders lay out separately, so an
inserted node moves everything below it and the reader cannot tell drift from
change; a single layout removes that question.

## Context radius

How many hops out from a change the focused diagram keeps. 0 shows only what
changed, 1 its immediate neighbours. What it hides is counted on screen, never
silently dropped.

## Hand-off

Diff Bro opening your own mail client on a pre-addressed message rather than
sending anything itself. It seals the diff, hands a `mailto:` to the OS, copies
the sealed file to the clipboard, and stops — you press Send. This is why adding
email did not cost the offline guarantee: no socket is opened by the app.

## Copy content vs Copy as file

Two different intents, deliberately two commands. **Copy content** puts
characters on the clipboard — right when you are pasting into an editor.
**Copy as file** puts a real file there, for a destination that wants one: a
mail draft, a chat window, a folder. A secret snippet offers only the first, because
the second would write its plaintext to disk.

## Staged file

The temporary copy Copy as file puts on the clipboard. A file on the clipboard is
a _path_, so the bytes must exist until the paste happens. Staged files live in a
`0o700` directory under the OS temp dir, are pruned after 30 minutes, and are
swept on quit and again on next launch.

## catalogue

`src/Shared/I18n/en.json` — every user-facing string in the app, keyed by a
dotted id. Read by BOTH processes: vue-i18n in the renderer, `@intlify/core` in
main. Editing wording means editing this file, not a component.

## key (i18n)

The dotted id a piece of UI asks for, e.g. `menu.file.save`. Code holds keys;
the catalogue holds words. `scripts/check-i18n.mjs` fails the build if a key has
no entry, or if an entry has no call site.

## pseudolocale

`en-XA` — a GENERATED locale (`node scripts/pseudolocale.ts`), not a
translation. It accents every letter, brackets the message and pads it ~40%, so
one run makes three failures visible that no unit test catches: a string that
was never extracted (it stays plain ASCII), a container that cannot take a
longer language (it clips), and a broken interpolation (`{name}` renders
literally).

## Sharing on the local network

- **LAN** — _Local Area Network._ The office or home network your computer is on.
  Diff Bro's network sharing stays inside it: sockets bind to private addresses
  only, and announcements do not cross a router (`src/Modules/LAN`).
- **mDNS** — _Multicast DNS._ How devices on one network announce themselves
  without a server (UDP 5353 on `224.0.0.251`). Diff Bro announces
  `_diffbro._tcp` with the name you chose, your key's fingerprint and a port.
- **Peer table** — the computers heard announcing themselves, each kept until
  its announcement runs out. Announcements are unauthenticated, so it is capped
  and a live peer keeps the address it was first seen at.
- **Rate limit** — how many times one sender or address may do a thing in a
  moving window: three pairing requests a minute, ten items a minute.
- **Admission** — how many connections one address may hold open at once (four),
  so a single machine cannot take every slot the listener has.
- **DNS-SD** — _DNS Service Discovery._ The record layout (PTR, SRV, TXT) mDNS
  uses to say which services a device offers (`encodeAnnouncement.ts`,
  `decodePacket.ts`, `src/Modules/LAN/Infrastructure/Discovery/`).
- **Pairing code** — the one-time six-character code shown on the screen of the
  person being added and typed by the person adding (`pairingCodes.ts`).
- **Confirm code** — the four characters both screens show after a correct
  pairing code; the person being added presses Add only when theirs matches,
  and only then are both keys stored (`confirmCode` in `pairingCodes.ts`).
- **Nearby** — people on your network you haven't added yet, listed under your
  people in the Share dialog and in Settings ▸ Network, each with Add.
- **Commit-then-reveal** — the adder sends a hash of a random value first and
  reveals the value only after seeing the other side's, so the pairing code
  cannot be steered: someone in the middle gets one guess per request.
- **Stopped-sharing notice** — the message Stop sharing sends, signed with your
  key so nobody else can forge it (`signRevoke.ts`, `revokerOf.ts`).
