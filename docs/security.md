# Security model

Diff Bro is offline-first and treats every imported file as hostile. The crypto
lives in small, pure, unit-tested modules in the main process; the sandboxed
renderer never sees key material.

## Offline guarantee

The app never makes network requests. A session-level kill-switch cancels every
request that isn't the app's own `diffbro://bundle/` / `devtools://` / `blob:` /
`data:` (dev mode also allows the local Vite server), backed by a strict CSP, `sandbox: true`,
`contextIsolation`, a deny-all permission handler, and a `will-navigate` block.
The request filter and the permission handlers (requests, checks, devices, and
the HID, serial and USB choosers, each answered with no device) are installed on
the default session and on every session made later (`session-created`).
The spellchecker is off in every session, with no languages and its dictionary
download URL pointed off the network, because Chromium downloads dictionaries
from the browser process, past the kill switch.
No telemetry, no auto-update, no CDN assets.

**Emailing a diff does not change this.** Diff Bro never sends: it seals the
file, hands a `mailto:` to your OS, copies the sealed file to the clipboard, and
stops. Your own mail client does the sending, and it is outside this fence — the
guarantee is about what this process does. An in-app SMTP client was specced and
rejected rather than shipped, because the kill switch would not have caught it:
it filters `session.defaultSession.webRequest`, which is Chromium traffic only,
so a main-process `tls.connect` would have been invisible to it.

**Sharing on the local network is the one exception.** While Settings ▸
Integrations ▸ Network ▸ Share on this network is on (the default), Diff Bro
opens two sockets in the main process:

- **Discovery:** mDNS, UDP 5353 on `224.0.0.251`, multicast TTL 1, so
  announcements do not leave the subnet.
- **Delivery:** one TCP listener on a random port.

The TCP listener binds only to private interface addresses (RFC 1918,
link-local), never `0.0.0.0`: `listenOnPrivate` itself drops any other address
it is handed. A connection from any other address is dropped before it is read.
The loopback is never a peer: an announcement from it is dropped, an address in
it is never dialled (`isPeerAddress`), because any program on this machine could
answer there. A connection is admitted only from the subnet of the interface it
came in on (`isOnLink`), so a private address routed in from another network is
dropped unread. Tunnel and virtual interfaces (VPNs such as `utun`/`wg`/`tun`,
container and VM bridges such as `docker0`/`vmnet`/`vboxnet`, macOS Internet
Sharing's `bridge`) are never bound or announced on; Node reports no interface
flags, so they are known by name. An IPv6 /64 counts as one address for the
four-connection cap. The mDNS socket has to listen on UDP 5353 on every
interface, because macOS and Windows deliver multicast only to a wildcard bind.
It processes a packet only when it comes from a private address. The
announcement carries the name you chose (by default the computer's name), your
key's fingerprint and the port. It never carries an email address or a key.

- **Show me to others** off stops announcing.
- **Share on this network** off closes both sockets.

macOS and Windows may ask once whether Diff Bro may accept incoming
connections. IT can allow-list the service type `_diffbro._tcp`. See
[Sharing on the local network](#sharing-on-the-local-network).

**Connecting a Claude app does not change it either.** `diffbro mcp` speaks
MCP over **stdio**: the Claude app launches it and talks through its stdin and
stdout, so Diff Bro opens no socket and listens on no port. What Claude reads
leaves through the Claude app the user configured, the way an emailed diff
leaves through their mail client. It is off until the user turns it on. See
[The Claude connection](#the-claude-connection-diffbro-mcp).

**Running a snippet leaves the app offline, but not what you run.** Diff Bro opens
no socket to do it. The interpreter you pick can, and so can your script. It is
off until you enable a language. See [Running a snippet](#running-a-snippet).

**Reading a file out of git does not change it either.** The Merge module's
`GitGateway` (`src/Modules/Merge/Infrastructure/`) spawns `git` to answer two
questions — where the repository begins, and what a file looked like at a
revision — the same way `gitConfig.ts` beside it spawns it to register the
difftool. A subprocess is not a network client, and the vocabulary
is `rev-parse` and `show`: nothing that can fetch, pull, clone or `ls-remote` is
reachable, so git cannot be asked to open a socket on the app's behalf.

The fence around it, because a repository someone cloned is untrusted input and
repo-local config has been an execution vector before:

- `execFile` with a FIXED argv, never a shell, and git named by an absolute path
  found in an absolute `PATH` folder (`gitProgram`): Windows looks for a bare
  program name in the child's working directory first, and that directory is the
  repository, so a cloned `git.exe` would otherwise run. PowerShell, for Copy as
  file, is named by its path under `%SystemRoot%` for the same reason.
- **No renderer reaches git at all.** There is no `git:*` IPC handler: the only
  caller is the CLI, whose arguments main parsed itself, and the file it reads
  out of a revision is staged and vouched for (`vouchFor`, in
  `src/App/MainProcess/Cli/cliRoute.ts`) like any other path. An IPC that took a path from the renderer would be an
  arbitrary-file-read primitive for anything committed in any repository on the
  machine, which is exactly what the Comparison module's provenance allowlist
  (`ReadGateService`) exists to prevent.
- A revision is validated against a narrow pattern, may never begin with `-`,
  and is followed by `--end-of-options`; a path may not be absolute and may not
  contain `..`.
- Every invocation carries `core.hooksPath=`, `core.fsmonitor=` (a command git
  will otherwise SPAWN), `core.editor=true` and `protocol.ext.allow=never`.
- The environment is rebuilt rather than inherited: every `GIT_*` variable is
  dropped, because `GIT_DIR`, `GIT_INDEX_FILE` and
  `GIT_ALTERNATE_OBJECT_DIRECTORIES` each redirect git at something other than
  the repository main chose. `GIT_CONFIG_NOSYSTEM=1` and
  `GIT_TERMINAL_PROMPT=0` are then set.
- A blob is capped at 32 MB — past that the streamed reader is the right tool,
  and a revision is no reason to hold more in memory than a file would be.

## Writing a merged file

Diff Bro writes over a file you already had in exactly one situation: a
`git mergetool` run it was invoked for. Everything else it produces is a NEW
file you chose the location of.

The fence is the shape of the surface rather than a check inside it. Main
remembers the `$MERGED` path from the LAUNCH argv; `merge:write` takes the
resolved **text** and nothing else, so there is no argument through which the
renderer could name a file — the same shape as `clipboard:writeFile`, which
takes bytes and a display name. With no mergetool launch there is no path held,
so the handler writes nothing at all whatever arrives, and a session is spent
once used.

### The conflicts list widens that to the whole walk

`git mergetool` walks the conflicted files one launch at a time, and the list
lets a reader answer them in their own order — so main writes files this
launch's argv did not name. That is a real widening of the most sensitive
surface in the app, and it is fenced the same way rather than differently:

- The renderer addresses a row by its **index** into the list main built
  (`merge:take`, `merge:open`). It never sees a path — a row carries a display
  name and a directory label — and there is no handler that takes one.
- Every path is recomputed in main from the repository root plus that row's
  entry, and `isRepoRelative` refuses anything absolute, option-shaped, or
  climbing out with `..`.
- Verification happens at **use** time, never at list time. A row can stop being
  unmerged between the dialog opening and the click, so each write re-runs
  `git diff --name-only --diff-filter=U` and refuses a row that is no longer in
  it. A stale list fails closed.
- A file answered out of order still gets a launch of its own later. It no
  longer has markers, so it is short-circuited **before** the marker guard and
  released with a `written` sentinel; refused there instead, it would write no
  sentinel and hang the terminal for the launcher's full two hours.
- The list itself is built from a size-capped, binary-sniffed read of each
  working copy. A file that cannot be opened as text is listed as `blocked` and
  can only be answered whole-file from the index — never decoded and written
  back.

The middle pane is a full editor, and that costs nothing here: `merge:write`
already took arbitrary text, so a renderer that wanted to write something
neither side said could always do it. Editing widens what the READER can
express, not what the surface accepts.

The index also decides which marker blocks are REAL. A document about merge
conflicts carries marker-shaped lines of its own, and the parser cannot tell
them from git's — offering one as a decision dropped half the document. git
never writes markers into the index, so a block that appears verbatim in a
pristine side is prose and stays put. With no index there is nothing to check
against and nothing is demoted: guessing would drop a real conflict.

The three inputs are read out of git's index (`:1:`/`:2:`/`:3:`) through the
same argv fence as any other git call — fixed vectors, `--end-of-options`, the
path checked as `blobVector` checks it (`repositoryPath`), and the stage one of three integers
the app chooses. `name-rev` labels the panes with the branches, and takes only
`HEAD` or `MERGE_HEAD`: literals, never a string from anywhere. All of it is
still untrusted input, so the binary refusal applies to each.

`mergetool.diffbro.trustExitCode` is `true`, which is only honest because the
merge launcher WAITS for `$MERGED` to change before it exits. The app is
single-instance, so the launch itself returns immediately; a script that exited
there would tell git the conflict was resolved before anyone had looked at it.

## File access (compromised-renderer threat model)

The pages are served from a privileged custom scheme, `diffbro://bundle`
(`registerBundleScheme`, `serveBundle`), which answers only for files inside the
renderer bundle, never from `file://`. A page's origin is therefore the bundle,
not the whole disk: `fetch('file:///…')` is refused (it is cross-origin, and the
kill switch cancels `file://` outright), and the `grantFileProtocolExtraPrivileges`
fuse is off in packaged builds (`tests/e2e/App/Security/fileProtocol.spec.ts`).

Main answers `window.api` only for the top frame of one of its own windows
while that frame shows a page of the bundle (`isOwnFrame`, checked for every
channel before the request is parsed). A frame embedded in the page, or a page
of any other origin, is refused as a malformed request is; see
[IPC & security architecture](ipc-security.md).

All filesystem access lives in the main process; the renderer only asks. Because
the threat model assumes the renderer can be compromised, `file:read` will not
serve an arbitrary path: a path is readable only after it was returned by the
open dialog or registered from a **real** OS drag-drop (the preload,
`src/App/WindowApi/composeWindowApi.ts`, registers it via
`webUtils.getPathForFile` before the read is requested). A path the renderer
merely invents is refused, and reads under `userData` are denied outright — so a
compromised renderer can't turn `file:read` into an arbitrary-file-read primitive
(SSH keys, tokens, or the key files themselves on installs with no OS keychain).

Files a file manager copied are read (`clipboard:readFiles`) only on the person's
own paste: main watches the window's `before-input-event`, which carries real
key presses from the OS and nothing a page can make up, and answers the request
only within two seconds of a Ctrl or Cmd+V there, once per press
(`pasteGestures.ts`). Otherwise the window could read whatever file sits on the
OS clipboard whenever it liked.

### Show in folder

The Snippets panel's menu and a saved diff's row menu can reveal their store in the OS file manager. The
renderer sends a store name; main maps it through `revealableStoreFile`, which
allows `vault` and `snippets` only, joins it to the data directory and calls
`shell.showItemInFolder`. Any other name returns `unknown-store` and reveals
nothing. What is selected is the encrypted store file, never a decrypted copy.

Settings ▸ Storage and ▸ Logs, and the error report, carry the same name on a button. Each sends
no path either: main opens the data folder or the log it already knows.

### Files the OS hands over

An "Open with" launch is a second instance carrying paths and no verb. The paths
come from the OS, never from the renderer, and they are vouched for in MAIN with
`vouchFor` before the command is delivered — the same bounded allow-list
`diffbro compare` already uses, so `file:read` will serve them and nothing else.
No IPC handler was added for it: the command rides the existing `cli:command`
channel and its `cli:ready` pending queue.

Arriving from Finder makes a file no more trusted than one picked in the app. It
goes through the same `file:read`, the same size caps and the same adapter
validation. `openWithOf` (`src/Modules/Cli/Domain/`) itself is pure — it decides on SHAPE and never
touches the filesystem, so existence and permission stay the fence's business.

The associations are declared `role: Viewer` / `rank: Alternate`, which puts the
app in the Open-with LIST without making it the default handler for any
extension.

The app's own two formats, `.diffbro` and `.diffbrokey`, are declared
`rank: Owner`: nothing else opens them. A double-clicked one arrives on the same
queue and is vouched for the same way, then `ownFileOf`
(`src/Modules/Cli/Domain/Launch/`) names its flow instead of a comparison:
`import-shared-diff` or `add-trusted-key`. The renderer runs each through the
handler a DROPPED file of that kind already uses, so the size caps, the shape
validation and the recomputed fingerprint are the ones the menu import applies.
A key is still only offered: nothing is trusted until the person confirms its
name and fingerprint in the Add trusted key dialog.

## Saved diffs (vault)

Saved comparisons are AES-256-GCM encrypted at rest with an install-specific key
held by the OS keychain (`safeStorage`). On Linux, Chromium's `basic_text`
fallback (used when no secret service is running) encrypts under a key compiled
into Chromium, so it counts as no keychain (`isKeychainProtecting`): new keys are
kept marked plain rather than appearing protected. Keys it wrapped before still
open. The entry's plaintext metadata is bound
as GCM AAD, so tampering (e.g. extending an expiry) makes the entry
undecryptable. Every entry auto-expires — default 1 h, up to a week (or is
kept until you delete it).

**The open comparisons are stored the same way.** Whatever is open when you quit
is reopened on the next launch, so `session.json` holds the compared file
contents — the same class of data as a saved diff, and sealed with the same
vault key (AAD `session|v1`). It is rewritten as you work, replaced by an empty
marker once you close the last comparison, and never restored from a file that
fails authentication. A locked keychain leaves it untouched rather than
discarding it. **Settings → Storage** turns the whole thing off — which also
forgets the session already stored, rather than merely skipping the next write. There is one difference from a loaded file: a restored comparison
is the text as you left it, and stops following the file on disk until you open
that file again — a path is only re-readable after you choose it (see the
provenance allowlist in `src/Modules/Comparison`, lent by `src/App/MainProcess/Comparison/comparison.ts`).

**Where data lives.** Saved diffs (`vault.json`), snippets (`snippets.json`),
the open session (`session.json`), and the key files (`identity.*`, `trusted-keys.json`, `vault.key`) are written
as files in a **configurable data directory** (Settings → Data folder), which
defaults to `userData`. Pointing it at a folder you control — under Documents,
say — means the data **survives an app reinstall** that wipes `userData`; the
folder is self-contained, so re-pointing at it after reinstall restores
everything. Writes are atomic (temp file + rename) so a crash can't corrupt a
store. Only a pointer to the location stays in `userData`.

**Metadata is not encrypted.** Only diff/snippet _content_ is encrypted. The
entry name, category names, timestamps, favorite flag, and a shared diff's
sender label are stored in plaintext in `vault.json` / `snippets.json` (they
organize the UI and form the AAD). Names can leak content — e.g.
`prod-secrets-rotation.diff` — so avoid putting sensitive information in names if
the data directory might be read by someone else.

**Key loss is not silent.** The vault and identity keys are regenerated only on a
genuinely first run (the key file is absent). If a key file _exists_ but can't be
loaded right now — a locked keychain, a DPAPI error after a profile move, a
recoverable corruption — the main process surfaces a distinct
`vault-key-unavailable` / `identity-unavailable` error and **never overwrites the
file**. The renderer keeps every saved diff and snippet intact and shows a
"try again once it's unlocked" notice, rather than purging entries or minting a
new identity (which would silently break every peer's trust).

**The key files are checked against each other.** `identity.pub` is taken from
`identity.key` on every load: its public keys and fingerprint are derived from
the private ones and the file is rewritten if it says otherwise, so an edited
`identity.pub` cannot hand out someone else's key. A trusted key's stored
fingerprint is recomputed from its two keys before it vouches for a signature
(`bad-trusted-key` otherwise). `trusted-keys.json` that is there but does not
read as a list is never written over (`trust-store-unreadable`), so a damaged
file keeps its bytes for recovery. The key files and the trust store are
written owner-only (`0o600`) and atomically, like the stores.

## Sharing diffs (sealed `.diffbro` files)

> Diagrams of the whole journey — the key exchange, what sealing builds, and the
> gates an import passes through — are in
> [How a sealed diff travels](sealed-diff-journey.md).

A shared diff is **sign-then-encrypt**, sealed for an **audience** — one
recipient or a whole team, in one file:

- The diff is encrypted **once** with AES-256-GCM under a random content key.
  That key is then wrapped separately for each recipient, using X25519 ECDH from
  a **fresh ephemeral key per file**. Adding a recipient adds a wrapped key, not
  a second copy of the diff.
- The audience — the sorted set of recipient fingerprints, digested — is what
  everything commits to: the Ed25519 signature covers `payload ‖ audience`, the
  content's GCM AAD covers `format ‖ audience`, and each wrapped key's AAD covers
  `format ‖ recipient-fingerprint ‖ audience`. So the recipient list cannot be
  edited, a key cannot be lifted from one recipient's slot into another's, and a
  recipient cannot re-seal the diff for a third party.
- The absolute expiry is signed and enforced on both ends — one week max.
  You choose it when saving; every copy dies at the same moment.

**The recipient list is not secret.** It travels in the clear so each recipient
can recompute the audience and verify the bindings above. Everyone the file is
addressed to therefore learns who else received it, and anyone holding the file
sees the fingerprints (not the names) it was sealed for.

**Filename integrity.** The on-disk name is a hash of the (authenticated)
ciphertext, so it leaks nothing about the diff and a **renamed file is refused**
on import. **Trusted keys must be named**: importing or dropping a `.diffbrokey`
prompts for a label, and adding your own key is rejected. Before the key is
stored the main process asks once more, in a dialog of its own that shows the
name and the fingerprint it recomputed, with Cancel as the default: the
window's naming dialog alone would let a compromised window trust a key
nobody saw. Manage names in the **Keys** segment at the top of the sidebar.

**No replay protection (by design).** Within its TTL a `.diffbro` file can be
imported repeatedly, and a re-delivered old share is indistinguishable from a
new one. The expiry you choose is therefore also the replay window — pick a
short one for anything sensitive, and a week only when convenience matters more. Sealing guarantees confidentiality, sender authenticity, recipient
binding, and integrity — but not freshness or once-only delivery. Treat a share
as "this sender sent me this content, valid until its expiry", not "this is new."

**Revocation is not a thing a `.diffbro` can have.** Once the file is on someone
else's disk and they hold the private key it is addressed to, nothing on your
machine changes bytes on theirs. What exists instead, in order of how
enforceable it actually is:

- **Expiry** — signed and checked on open, by our own code reading the local
  clock. A deadline, not a control: a patched build or a rolled-back clock
  opens it anyway. This is the closest thing to revocation there is, which is
  why the sender picks the window.
- **Removing a trusted key** — real, and local: no _future_ share can be
  addressed to them. It does nothing to what has already been sent.
- **Replacing your key** — see below. It is about impersonation, not recall.

## Emailing a sealed diff

A trusted key can carry an email address, typed by you. It is a delivery hint
attached to an identity, never a substitute for one:

- **The address never travels in a `.diffbrokey`.** It lives only in your own
  `trusted-keys.json`, so it can never be attacker-supplied on import, and a
  peer's key file cannot make you mail a third party.
- **Validated before it is stored**, not on the way out. Anything carrying CR/LF,
  a comma, a semicolon, angle brackets or whitespace is refused, so a stored
  address cannot inject a second header into the URL.
- **What you attach is the same sealed file** — sign-then-encrypt, bound to the
  audience, filename forced to a hash of its own ciphertext. Your mail provider
  holds ciphertext addressed to a key it does not have.

The key swap rides the same fence. **Email my key** opens an UNADDRESSED
`mailto:` (the key goes to someone not yet in your trust store) with the public
key staged on the clipboard as a file — the `attach` parameter stays refused,
and the draft's body carries the fingerprint for out-of-band verification.
Adding a key **from the clipboard** reads and validates it in the main process
(size-capped, shape-checked, fingerprint recomputed from the material) and
always lands in the same naming dialog a picked file does, and then in main's
own confirmation — there is no silent-trust path.

- **The recipient must still be a trusted key.** There is no route that mails a
  diff to an address you have not tied to one.

## The Claude connection (`diffbro mcp`)

A Claude app (Claude Code, Claude Desktop) can read parts of the library and
offer new snippets and comparisons for the user to review. Nothing about it is
on by default.

**Transport.** stdio only. The Claude app launches the app binary with the `mcp`
verb, a windowless instance that never takes the single-instance lock, and the
two exchange newline-delimited JSON-RPC (`McpSessionService`, hand-rolled: the
official SDK carries an HTTP server stack and 17 runtime dependencies). An
HTTP/SSE transport or a local socket into the running app were rejected, because
either one opens a socket in Diff Bro.

**Consent is a signed grant, not a setting.** Settings ▸ Integrations ▸ Claude holds a master
checkbox, **Let Claude apps on this computer use Diff Bro**. Ticking it shows what the
connection means and takes effect only on **Enable**. The switch and its five
scopes are written by main to `claude-grant.json` with an HMAC under a key
derived from the vault key (`signGrant.ts`, `verifyGrant.ts`). A plain flag in `settings.json`
would let any process able to write that file turn the connection on, which
would get around the keychain ACL that guards the vault key itself. The MCP
process reads the grant on **every** request, so unticking stops access at the
next call. A missing, malformed or forged grant reads as off.

**What is never shared, whatever the scopes** (`LibraryService`, negative-tested):

- **secret snippets**. Their promise is that the contents land nowhere
  readable, and a model's context is readable.
- **received diffs**. The sender sealed them for this user, not for a third
  party.
- expired diffs, keys, fingerprints, the trust store, settings and logs.

**Writes are proposals.** Claude cannot change or delete anything. A proposed
snippet or comparison is written by the MCP process as one AES-GCM file in
`userData/claude-inbox/`, encrypted with the vault key and with its id, kind
and timestamps bound as AAD (`ProposalInboxGateway`, in `src/Modules/Vault`). It lands atomically (temp, then
rename). Home lists it under **From Claude**, and only **Accept** turns it into
a snippet or saved diff, through the same stores the user's own edits use.
Only the MCP process creates inbox files and only the app deletes them, so the
two never write one file. Proposals expire after a week; at most 50 wait at
once.

**Input from the Claude app is hostile** (`inputReader.ts`). Every argument is
typed and capped: names 200 characters, notes 2,000, bodies 1 MB, at most 20
tags, a language from the editor's own list or none. A message over 2 MB is
refused unparsed, and an unknown method or tool is an error. Proposals render
only through Vue text interpolation.

**Connecting from Settings** (`AppConnectService`, with `ClaudeAppsGateway`
holding the files and the CLI). Two more exits from the sandbox, fenced like the
others:

- **Claude Code.** **Connect** runs `claude mcp add --scope user diffbro --
<this app> mcp` through `execFile`, with no shell.
  - The executable is the first that exists in a fixed list of install
    locations computed in main, the user's own first. A Dock-launched app has
    no shell `PATH`, and running a login shell to find one would execute the
    user's rc files.
  - The argv is built in main from `process.execPath`. The renderer names only
    the target, `'code'` or `'desktop'`.
  - Main shows the confirmation itself, so the renderer cannot skip it.
  - The spawn carries `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1` and
    `DISABLE_AUTOUPDATER=1`. Main still opens no socket: like the mail
    hand-off, the work is done by the user's own app.
- **Claude Desktop.** **Connect** merges one `mcpServers.diffbro` entry into
  `claude_desktop_config.json` and leaves every other key alone.
  - It writes atomically (temp, then rename).
  - It saves the previous file as `claude_desktop_config.json.diffbro-backup`.
  - It refuses a file it cannot parse or that is over 8 MB, rather than
    replacing it.
- **Status.** It is read from `mcpServers.diffbro` in `~/.claude.json` and in
  the Desktop config, size-capped, and never sent anywhere. `claude mcp get`
  was rejected because it health-checks the server by launching a second
  Diff Bro.

**Activity.** Every call is logged to `claude-activity.jsonl` with its time,
tool and the name of the item it touched, never contents. Settings ▸ Integrations
shows the most recent 200 and can clear them.

**Reach.** Any process running as the same OS user can launch `diffbro mcp`. On
macOS that process still needs the keychain item the app's code signature
unlocks, and without a valid grant it answers nothing.

**Launches it is handed** (`forwardLaunches.ts`, macOS). It is a process of the
same bundle, so LaunchServices may deliver a Dock, Spotlight or Finder launch
to it instead of starting the app, which left Diff Bro running with no window.
It passes the launch on with `/usr/bin/open -n -a <its own bundle>` through
`execFile`, no shell. The bundle comes from its own executable path, and the
only arguments are the paths macOS sent in `open-file`. Nothing from the Claude
app reaches that command.

## Running a snippet

Off by default. Settings ▸ Integrations ▸ Languages enables PHP, Python or curl: main
asks first, then looks for the program itself and takes the first it finds in
`PATH` order (the one a shell would run), or opens its own file dialog when it
finds none. Every program must
answer `--version` as that language.

Detection runs only after that confirm, or from Find again while the language is
on, never at launch or when Settings opens, because it runs `--version` on each
candidate. Main reads the `PATH` dirs and fixed per-OS dirs with `fs` (Homebrew
included, since an app started from the macOS Dock gets a minimal `PATH`); it
never starts a shell to search. It skips, without running them, the Windows
Store's `WindowsApps\python.exe` alias and macOS's `/usr/bin/python3` when the
Command Line Tools are missing: each opens an installer. On Windows it does not
look in folders at the root of `C:` (`C:\php`, `C:\xampp`, `C:\laragon`), which
any user of the machine may create; Browse… still reaches them.

Turning a language off keeps its program, and turning it on again reuses it. If
it has gone, main looks again and says which one it found.

**What a script can do:** anything you can. It reads and writes your files and
uses the network with your access. Nothing sandboxes it, and this is not covered
by the offline guarantee: the app makes no request, the program you chose might.
The first run ever says so in a dialog from main, then never asks again.

**The fence:**

- A run sends a language and code, never a path, an argument or a command. The
  executable lives in a main-only file outside the stores `store:save` accepts.
- The window can name a program in two ways only. It picks a detected one by
  its index in main's own list. Or it sends a typed path, which main refuses
  unless it is absolute, not a network (UNC) path, and an existing executable
  file, then shows in a native confirm before running anything, and adopts only
  if it answers `--version` as that language. Browse… is main's own dialog.
- `spawn` with a fixed argv per language and no shell. Code goes over stdin, so
  no plaintext lands in a temp file. It starts in your home folder, never the
  folder the app was launched from: Python puts its working directory first on
  `sys.path`, so a launch folder could otherwise plant a module.
- curl reads no program, so a curl snippet's own words are its argv
  (`curlArgs.ts`), after a fixed `--no-progress-meter`. Main splits them the
  way a shell splits words (quotes, backslashes, continued lines) and refuses
  anything a shell would act on instead: `| & ; < > ( ) $` and backticks outside
  single quotes, a second command, an unclosed quote. Nothing is expanded, and
  still no shell runs. curl's own options can read and write files (`-d @file`,
  `-o`), as a Python script can.
- Changing the program never turns a language on, on or off; turning one on is
  always main's warning first.
- A run belongs to the window that started it, which alone can stop it.
- Secret snippets do not run: main refuses a secret's id, because a script could
  print or write what it holds.
- A run is stopped after the minutes set for its language (2 by default; 0 is
  no limit, and Stop ends it), or at 1 MB of output, and on tab close and quit,
  with the process tree killed: a process group on macOS and Linux, `taskkill`
  from System32 on Windows. A grandchild that leaves its group, or any child
  when the app crashes, can outlive it.
- The window sets that time by sending a language and a number. Main refuses
  anything but whole minutes from 0 to 1440 (past 2^31 ms a timer would fire at
  once), and a hand-edited `runners.json` falls back to 2.

**What it does not stop.** Any snippet that is not secret can run, including a
Claude proposal or an import, so after the first confirmation code from elsewhere
is one click away. And since the code comes from the renderer, a compromised
renderer can run what it writes once a language is enabled, and can leave out a
secret's id. Enabling a language is the fence for that case, which is why it
belongs to main and is off by default.

## Sharing on the local network

Diff Bro instances on the same network find each other and exchange keys, diffs
and snippets directly. The sockets, and what fences them, are in the
[Offline guarantee](#offline-guarantee).

- **Adding someone** stores both public keys, each exactly as importing a
  `.diffbrokey` does. One exchange proves both:
  - their screen shows a one-time pairing code, and you type or paste it;
  - the code is derived from both keys and two nonces, the adder committing
    to its nonce first, so someone in the middle gets one guess per request;
  - a request that never keeps its commitment has still been handed a nonce.
    After five of those in ten minutes, from all addresses together, no
    request is answered until the ten minutes have passed;
  - a wrong code cancels the request;
  - a correct code stores nothing yet. Both screens show a four-character
    confirm code derived from the pairing code, and they press Add only if
    theirs matches yours. A key swapped in the middle gives the two sides
    different pairing codes, so your typed code fails before any confirm code
    is shown;
  - their Add stores your key and tells your side to store theirs. Decline,
    expiry or a dropped connection stores nothing on either side;
  - neither code is stored.
    An instance on the version before the confirm step announces `v=1` and is
    listed as needing an update, with Add disabled.
- **Sending** seals the diff or snippet exactly as Share does, then sends the
  sealed envelope. The recipient opens it with the same checks a `.diffbro`
  file gets (signature, audience, expiry). Secret snippets are never sent.
- **Receiving** accepts items only from keys you trust, rate-limited per
  sender, capped in size before they are read. Anything waiting is kept as the
  sealed bytes, no new encryption, until the sender's expiry. One sender may
  keep ten items waiting, and no more than 64 MiB of them.
- **Stop sharing** removes the other person's key and tells them with a
  notice signed by your key, so nobody else on the network can forge it.

**What the network sees.** Nothing on the wire is encrypted beyond the sealed
envelope, so anyone on the subnet can see who sends to whom, when, and how
many bytes. An item's frame names only its sender's fingerprint. Its name and
kind travel inside the sealed envelope.

**What it cannot do:**

- **Claim a delivery.** The recipient signs every acknowledgement over the exact
  bytes it received, and the sender checks it against the key it trusts. Someone
  answering on another person's address gets the ciphertext, which they cannot
  open, and the sender is told the send failed.
- **Replay an item.** An item already waiting, opened or declined is refused
  until it would have expired. It is recognised by the bytes GCM authenticates
  (nonce, tag and ciphertext), so reordering its recipient list or adding a
  field does not make it new; a share with a field the format does not have is
  refused outright. An entry dated in the future is refused, so the
  one-week ceiling holds from now.
- **Silence someone.** A sender's allowance is charged only after their
  signature checks out. Frames that fail are charged to the address they came
  from.
- **Exhaust the app.** The listener holds 32 connections, four to an address.
  An accepted connection has five seconds to say something and each frame 60
  seconds to arrive whole. The fingerprint an item's frame names is a claim
  nobody has proved yet, and trusted fingerprints are announced on the
  network, so the size of one frame (25 MiB) is not the bound: every
  connection together may buffer 64 MiB of item bodies, counted when a frame
  announces its length and before a byte of the body is kept. A connection
  whose item does not fit is dropped; the room comes back when an item arrives
  whole, faults or its connection closes. One sender may keep ten items and
  64 MiB waiting, a dialled address has five seconds to answer, and the peer
  table caps each address at sixteen entries and every entry at two minutes
  without a fresh announcement. What this does not stop: whoever can reach the
  listener and names a trusted fingerprint can announce two full-size items
  and hold that room for a minute at a time, so receiving can be delayed by
  someone on the network. It cannot be made to cost more memory than that.
- **Rename someone you added.** Anyone you added is shown by your own label,
  never by the name they announce. A key you add is saved under the name you
  clicked. Direction overrides and invisible characters are removed from every
  announced name.
- **Replay an old Stop sharing notice.** A notice older than when you added that
  person back is ignored.

A packaged build refuses to start with `--remote-debugging-port` or
`--remote-debugging-pipe`: the DevTools protocol would hand the renderer, and
everything `window.api` can do, to whoever connects.

## Copy as file, and the plaintext window it opens

**Copy as file** puts a real file on the clipboard. A file on the clipboard is a
_path_, so the bytes must exist on disk until you paste — which for a snippet
means its plaintext lives briefly outside the vault. That is a real trade, so it
is bounded rather than assumed away:

- a `0o700` staging directory under the OS temp dir;
- pruned 30 minutes after staging, and swept on quit **and** again on next
  launch (a crash skips the first, and plaintext surviving a reboot is the
  failure that matters);
- names slugged flat, so a snippet titled `../../.ssh/config` cannot escape;
- **a secret snippet refuses Copy as file** — its whole guarantee is that the
  contents never land somewhere readable, which a volatile text clipboard
  honours and a file does not. Copy content still works;
- a sealed `.diffbro` is unaffected: it is ciphertext, so staging it exposes
  nothing.

**Export as file** writes a snippet's plaintext where the user picks, through
`diff:exportFile`, still the one handler that writes renderer-supplied text.
Its `text` format takes a display name; main strips path characters and keeps
the extension only when it is one of the snippet syntaxes' (`exportTarget.ts`,
`src/Modules/ImageExport/Domain/`),
otherwise `.txt`, so the renderer cannot ask for an executable one. A secret
snippet refuses it, for the same reason it refuses Copy as file.

## Replacing your key (rotation)

**Security ▸ My Key ▸ Replace My Key…** generates a new identity and keeps the previous
one as **decrypt-only**. What it buys is narrow and worth stating exactly:

- A leaked private key stops being able to **sign new files in your name**, once
  each peer holds your new key.
- It does **not** make diffs you already shared unreadable. Those were encrypted
  to the _recipient's_ key; yours only signed them.

The old private key is **retired, never silently destroyed** — a diff sealed to
it before the rotation is still addressed to a key this machine holds, and
`openSealedWith` tries the current identity first, then each retired one. Only a
retired key ever decrypts; nothing is signed or sealed with one again. Destroying
them is a separate, acknowledged action (the right move after a leak), and it
permanently gives up any unopened diff addressed to them.

A new key carries a **rotation record** — `{ from, to, at }` signed by _both_ the
old key and the new one — so a peer who already trusts the old fingerprint sees
"this replaces a key you trust" instead of "unknown key". It is **advisory**:
whoever holds a leaked private key can sign a rotation to a key of their own, so
the record downgrades the out-of-band check and never replaces it. The predecessor's
signing key is read from the local trust store, never from the file, and the
import dialog names which key vouched and still says to verify.

## Keys and formats

- Identity private keys are wrapped by the OS keychain in `userData` and never
  cross IPC. Public keys are exported/copied in an obfuscated `dbk1:` envelope
  (a public key isn't secret — this just stops casual text-editor readability).
  Import takes only that envelope and the current key format, `diffbro-key/2`.
- Every trust decision keys off a **128-bit fingerprint** (32 hex chars) over
  both public keys — trusted-key lookup, the audience binding in the signature,
  and the GCM AAD. 128 bits keeps a targeted crafted-keypair second preimage at
  ~2¹²⁸ and collisions (adversary controls both keys) at ~2⁶⁴.
- Wire formats are versioned (`diffbro-key/2`, `diffbro-share/4`) and matched
  exactly. **Rotation:** if a format is found vulnerable, bump its version
  constant in `src/Modules/Sharing/Domain` and ship a release — old-format files then
  stop opening and all new files use the new version. (The current versions
  revoked the earlier 64-bit-fingerprint key/share formats.)

## Configuration backup

**Security ▸ Configuration ▸ Back Up… / Restore…**, and `diffbro backup <path>`,
write a single passphrase-encrypted (`scrypt` + AES-256-GCM) file containing your
identity keypair, trusted keys, snippet library, kept saved diffs, and settings.
The private identity key is read and written only in the main process and only
leaves it inside the encrypted blob.

Contents are decrypted and re-sealed under your passphrase rather than copied as
ciphertext, which is what makes the archive restorable on another machine — the
vault key never travels, and the passphrase is the only thing that opens the
file. **Expiring diffs are left out**: the reader asked them to die, and
restoring one months later would quietly undo that.

`diffbro backup` writes the same envelope inside a zip. Main keeps the
destination from the launch argv, like a mergetool's `$MERGED`, and spends it on
one write: the window sends only the passphrase, which main holds to at least 8
characters, so it cannot name the file. The destination is a path typed into a
shell, so it is refused rather than trusted — a network (UNC) path, a
directory, a missing parent, an existing file, or anywhere inside the app's own
data directory (`checkDestination`, `src/Modules/Backup`).

## Snippets

The snippet library is encrypted at rest with the same vault key (no expiry).
Each box is bound to its id, salt and creation time, and from binding v2
(`snippetBindingV2`, `binding: 2` on the entry) to its **secret** flag as well, so
a `snippets.json` edited to unmask a snippet no longer opens, in the window or
for Claude. Changing the flag seals the content and every version again; an
older entry is moved to v2 the first time it opens. Entries still on the older
binding (never opened since) open as before. A
snippet can be dragged into the diff pane to be compared; a **secret** one
cannot, for the same reason it has no image export — the mask exists so the
plaintext is not on screen, and a diff pane is the largest screen there is. Only
the snippet's id rides the drag, never its body, so a drop target outside the app
cannot read it. A
category (or the whole library) can be exported as a passphrase-protected,
**signed** `.diffbrosnip` file — no recipient key exchange needed. On import, a
decryptable file is still treated as hostile (the passphrase gates
confidentiality, not the sender's honesty): the main process validates the
bundle's shape and enforces count/size caps (`bundleRefusal`, `SNIPPET_LIMITS`) before the
renderer touches it, so a malformed-but-decryptable file can't half-write state
or blow the localStorage quota. The same check guards the config-restore path.

### Editing the rendered view

A Markdown or Jira snippet's rendered view is editable — the caret sits in real
`contenteditable` DOM, and every edit is read back out and re-serialized to
markup. Two things keep that inside rule 8 (no injection sinks):

- **Rendering stays interpolation.** The block tree is drawn by the same
  `JiraRendered`/`JiraInline` components the read-only preview uses — `v-for` and
  text interpolation, never `v-html` or `innerHTML`. `contenteditable` lets the
  _user_ mutate the DOM; it does not parse a string into markup.
- **Paste reads `text/plain` and nothing else.** A default paste into a
  contenteditable inserts the clipboard's `text/html` flavour, which is
  attacker-authored markup (`<img onerror=…>`, `<iframe>`) landing in the DOM
  behind Vue's back and then being serialized into the user's snippet. So the
  handler calls `preventDefault()` and inserts only
  `clipboardData.getData('text/plain')`. **`text/html` is never read** — do not
  "improve" paste by honouring it.

Reading back (`domToBlocks`) touches only `nodeName`, `childNodes`,
`textContent` and a fixed class whitelist. Anything the whitelist does not name
degrades to its `textContent`, so an element that somehow reached the DOM can
only ever come back out as text — it can never be promoted into markup.

## Tools → Encrypt/Decrypt Text

The local passphrase text tool uses **authenticated AES-256-GCM only**
(scrypt-derived key, random salt/IV embedded in a self-describing blob). An
unauthenticated mode (CBC) was removed: without a MAC, a tampered blob can
decrypt "successfully" to attacker-influenced garbage — a footgun for a tool
reached for precisely when integrity matters.

Every passphrase blob (text, a snippet bundle, a configuration backup) carries
its scrypt cost in a `kdf` field, bounded on open. A blob without one is
refused; the N=2¹⁴ default that files from before the field were read with was
removed in 0.14.0.

---

Before each release, verify: zero outbound traffic while diffing (Wireshark /
Process Monitor); the sealed-share roundtrip in the Docker env; and grep for new
network calls in any added dependency.
