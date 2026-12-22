<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/hero-dark.svg">
    <img src="docs/brand/hero-light.svg" width="900"
         alt="Diff Bro — an offline-only diff viewer for Windows, macOS and Linux">
  </picture>
</p>

<p align="center">
  <img src="docs/screenshots/diff-dark.png" width="880"
       alt="Diff Bro comparing two files side by side, each pane named at its top right, beside the sidebar's Home panel">
</p>

## Features

- **Compare** two files or pasted texts, split or inline, and step through the changes.
- **Understands data**: spreadsheets, CSV, JSON, YAML, XML, lockfiles and diagrams compare by meaning.
- **Keep** comparisons and snippets in an encrypted, tagged library.
- **Share** a sealed file only the people you picked can open, or send it on your local network.
- **Tools**: format JSON, decode a token, convert a timestamp, encrypt text and more.
- **Quick look-up**: a global shortcut finds any snippet or diff without raising the app.
- **Terminal and git**: a `diffbro` command, `git difftool` and `git mergetool`.
- **Offline**: no account, no telemetry, no internet requests.
- **Yours**: twenty themes, nested tags, tours you do on sample files.

## Install

[Windows, macOS and Linux installers](https://github.com/mindaugaskasp/diff-bro/releases/latest)
(macOS 13 or later), or:

```bash
brew tap mindaugaskasp/tap && brew install --cask diff-bro
```

## Docs

- [Features](docs/features.md) · [Roadmap](docs/roadmap.md) · [Glossary](docs/glossary.md)
- [Security model](docs/security.md) · [IPC & security](docs/ipc-security.md)
- [Packaging](docs/packaging.md): unsigned builds, Homebrew, releasing
- [Architecture](docs/architecture.md) · [Standards](docs/standards.md) · [Docker](docker/README.md): build from source

[Mozilla Public License 2.0](LICENSE)
