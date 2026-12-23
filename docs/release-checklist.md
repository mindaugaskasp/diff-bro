# Release checklist: what only a person on Windows can prove

E2E runs on Linux (and the darwin-gated specs on macOS, nightly), so a Windows
interaction bug is invisible to every automated job. `packaged` in `ci.yml`
proves the exe starts and answers the Claude connection over stdio; it cannot
click the tray, sign in, or paste into Explorer. Run these on a Windows machine
against the **installed** release candidate (the Squirrel installer from the
release workflow's artifacts, not `npm run dev`), on a fresh user profile where
a step says so. Tick each in the release PR.

A Windows Playwright job was considered and left out: E2E needs a virtual
display and the X11 clipboard pool (`tests/e2e/Support/workerEnv.ts`), neither
of which exists on a Windows runner, and the tray and sign-in paths need a real
desktop session that a hosted runner does not give.

## Install and first launch

- [ ] The installer runs without a SmartScreen block beyond the expected
      "unrecognised app" prompt, and the app opens on the start surface.
- [ ] The exe's Properties ▸ Details shows the tagged version as its product version.
- [ ] `%APPDATA%\Diff Bro` holds the profile; nothing was written beside the exe.

## Tray: close and restore

With Settings ▸ Desktop ▸ _Keep running in the notification area when the
window is closed_ **on**:

- [ ] Closing the window leaves the icon in the notification area and the
      process running (Task Manager).
- [ ] Clicking the icon brings the window back where it was, with the open
      comparison still there.
- [ ] The quick look-up shortcut opens Quick Look while the window is closed.
- [ ] Right-click ▸ _Exit_ ends the process; the icon goes.

With it **off**:

- [ ] Closing the window ends the process and leaves no icon behind.

## Start at sign-in

- [ ] Settings ▸ Desktop ▸ _Start Diff Bro when I sign in_ on, then sign out
      and in: the app starts hidden in the notification area, with no window and
      no error dialog (`--hidden` reaches the launch parser; see
      `docs/packaging.md`).
- [ ] `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` holds one entry,
      pointing at the installed version's exe.
- [ ] Toggle it off: the entry is gone, and the next sign-in starts nothing.
- [ ] After installing the next version over this one, toggling the setting
      rewrites the entry to the new versioned directory.

## Copy as file (PowerShell `SetFileDropList`)

- [ ] On a saved snippet, _Copy as file_, then paste into an Explorer folder:
      a file with the snippet's name and exact contents appears.
- [ ] Paste into an Outlook or Teams message: it arrives as an attachment.
- [ ] A secret snippet refuses _Copy as file_.
- [ ] With PowerShell in Constrained Language Mode
      (`$ExecutionContext.SessionState.LanguageMode`), _Copy as file_ reports a
      failure and leaves the clipboard as it was, never half-written.
- [ ] Quit the app: `%TEMP%\diffbro-clipboard-*` is gone. Kill it from Task
      Manager instead, start it again: the folder is swept at launch.

## Packaged app

- [ ] Open a `.diffbro` by double-click: it is imported in the running app
      (single instance), not a second window, and is refused the way the menu
      import refuses it when it is expired or from an unknown sender.
- [ ] Open a `.diffbrokey` by double-click, with the app closed and again with
      it running: the Add trusted key dialog shows its name and fingerprint, and
      nothing is trusted until it is confirmed.
- [ ] Drag two files onto the window: they compare.
- [ ] `diffbro compare a.txt b.txt` from a terminal (once Settings ▸ Terminal has
      installed the command) opens the comparison in the running app.
- [ ] Settings ▸ Integrations ▸ Claude ▸ _Connect_ to Claude Desktop writes its
      config (a backup beside it), and Claude Desktop lists the server.
- [ ] Windows Firewall raises no prompt at launch with network sharing **off**;
      with it on, the prompt names Diff Bro and private networks only.
