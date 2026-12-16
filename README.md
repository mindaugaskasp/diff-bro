<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/hero-dark.svg">
    <img src="docs/brand/hero-light.svg" width="900"
         alt="Diff Bro — an offline-only diff viewer for Windows, macOS and Linux">
  </picture>
</p>

<p align="center">
  <b>Stop pasting production configs into an online diff tool.</b><br>
  Compare two files, keep the ones worth keeping, and hand one to a teammate
  sealed —<br>with no account, no telemetry and nothing sent to the internet.
</p>

<p align="center">
  <img src="docs/screenshots/diff-dark.png" width="880"
       alt="Diff Bro comparing two files side by side, each pane named at its top right, beside the sidebar's Home panel">
</p>

## Install

| OS                            | Get it                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| **Windows** 10/11             | [`diff-bro-Setup-v<version>.exe`](https://github.com/mindaugaskasp/diff-bro/releases/latest)       |
| **macOS** 12+ (Apple silicon) | [`diff-bro-v<version>.dmg`](https://github.com/mindaugaskasp/diff-bro/releases/latest) or Homebrew |
| **Linux** (Ubuntu/Debian)     | [`diff-bro-v<version>.deb`](https://github.com/mindaugaskasp/diff-bro/releases/latest) or AppImage |

```bash
brew tap mindaugaskasp/tap && brew install --cask diff-bro
```

Installed with Homebrew? Uninstall with Homebrew too. Homebrew keeps its own
record of the install, and moving the app to the Bin does not clear it, so
`brew` still lists Diff Bro as installed. `brew uninstall --cask diff-bro`
clears that record even after the app is gone. Add `--zap` to remove your
library as well.

The same record is why `brew upgrade` stops with "It seems the App source
'/Applications/Diff Bro.app' is not there" after the app was deleted by hand:
an upgrade moves the old app out first. Clear the record with
`brew uninstall --cask diff-bro`, then install again.

Builds are not yet signed, so Windows and macOS warn the first time you open the
app — see [packaging](docs/packaging.md).

## What it does

|                           |                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Compare**               | Two files or two pasted texts side by side, with every change highlighted.                                                 |
| **Understands data**      | Spreadsheets, JSON, YAML, XML and diagrams compare by meaning, not just by line.                                           |
| **Keep**                  | Save comparisons and text snippets in a private, encrypted library.                                                        |
| **Share safely**          | Send a sealed file only the people you chose can open, and it expires on its own.                                          |
| **Share on your network** | Add a colleague with a one-time pairing code, then send diffs and snippets straight to their Diff Bro on the same network. |
| **Tools**                 | Format JSON, decode a token, convert a timestamp and more, without a website.                                              |
| **Make it yours**         | A System theme that follows your OS, twenty more, nested tags, and a quick search that finds anything in a keystroke.      |
| **Learn by doing**        | Short tours you do yourself on sample files, and one tip a day about what no button says.                                  |

Everything in detail: [features](docs/features.md).

## Private by design

- **Nothing goes to the internet.** The app makes no internet requests. Sharing on your local network is on by default and can be turned off in Settings ▸ Integrations ▸ Network.
- **Encrypted at rest.** Saved work is locked with a key your operating system keeps.
- **Shared only with who you pick.** Details in the [security model](docs/security.md).

## A look around

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/empty-state.png" alt="The start screen: two files, pasted text or a new snippet, beside the sidebar's Home panel"></td>
    <td width="50%"><img src="docs/screenshots/spreadsheet-diff.png" alt="Two Excel workbooks compared as aligned grids, changed cells boxed"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/diagram-diff.png" alt="Two Mermaid diagrams compared as one picture, added parts in green and removed parts in red"></td>
    <td width="50%"><img src="docs/screenshots/save-encrypted.png" alt="Saving a comparison with a name, tags and an expiry"></td>
  </tr>
</table>

## Build from source

Needs **Node 22.24.0+**. The app is strict TypeScript: Electron, Vue 3 and Pinia,
one folder per feature under `src/Modules/`, the shell in `src/App/` — see
[Architecture](docs/architecture.md).

```bash
npm install
npm run dev      # run it (own seeded profile, beside an installed Diff Bro)
npm run check    # lint, types, architecture, tests at 100% coverage, build
```

No local Node? Run it in Docker instead — see [docker/README.md](docker/README.md).

## Docs

- [Features](docs/features.md) — everything the app does
- [Security model](docs/security.md) — the offline guarantee, sharing and keys
- [Architecture](docs/architecture.md) and [IPC & security](docs/ipc-security.md)
- [Packaging](docs/packaging.md), [Standards](docs/standards.md), [Glossary](docs/glossary.md)

## License

[Mozilla Public License 2.0](LICENSE) — use it commercially; changes to Diff Bro's
own files stay open.
