// Electron glue over the Cli module: turns a launch's argv into one message for
// the renderer. Kept thin — the parsing is the module's.

import { app, clipboard, dialog, ipcMain } from 'electron'
import { homedir, tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { startCli } from '../Modules/Cli/index'
import { EXPLICIT_LANGUAGES } from '../shared-legacy/snippetLanguages'
import { splitRevisionArg } from './gitRevisionArg'
import { gitToolStatus, registerGitTool, sweepGitTemp, unregisterGitTool } from './gitTool'
import { ensureMainWindow } from './quickLook'
import { allowCliPath } from './files'
import { fileAtRevision, isRevisionSide, REVISION_ERROR_KEYS } from './gitCliFiles'
import { registerMergeIpc, routeMerge } from './mergeRoute'
import { t } from './i18n'
import { appendLog } from './logger'

// Unpackaged, `exe` is Electron itself, so the app directory has to travel
// with it or the shim launches Electron with the verb as its app path.
const where = () => ({
  exePath: app.getPath('exe'),
  home: homedir(),
  entryPath: app.isPackaged ? null : app.getAppPath()
})

// A shim on PATH and five git config --global mutations both put something
// OUTSIDE the app. Rule 7 fences shell.openExternal behind a confirm for the
// smaller act of opening a URL, so these ask too — a compromised renderer must
// not be able to install persistence silently.
const confirmed = async (message, detail) =>
  (
    await dialog.showMessageBox({
      type: 'question',
      buttons: [t('common.cancel'), t('dialog.continue')],
      defaultId: 1,
      cancelId: 0,
      message,
      detail
    })
  ).response === 1

// Started at import, before the app is ready: help and a malformed command
// answer in the terminal and exit before any window exists.
export const cli = startCli({
  translate: t,
  splitRevision: splitRevisionArg,
  syntaxes: EXPLICIT_LANGUAGES,
  shimPlace: () => ({ ...where(), platform: process.platform }),
  isInstallConfirmed: () => confirmed(t('dialog.cliInstall.message'), t('dialog.cliInstall.detail'))
})

// A command can arrive before any window exists (a cold `diffbro compare …`),
// so it waits here until the renderer says it is listening.
let pending = null
let listener = null

function deliver(command) {
  if (!command) return
  const win = ensureMainWindow()
  const live = !!listener && !listener.isDestroyed()
  appendLog({
    source: 'cli',
    level: 'info',
    message: `deliver ${command.name}`,
    context: { live, win: !!win }
  })
  if (live) listener.send('cli:command', command)
  else pending = command
  win?.focus()
}

/**
 * @param {string[]} argv
 * @param {string} [cwd]  the shell's cwd, which second-instance forwards
 */
/**
 * Vouched for here like every other path the app is handed.
 * @param {string[]} files  absolute
 */
export function routeOpenWith(files) {
  const list = (files ?? []).filter((f) => typeof f === 'string' && f.trim())
  if (!list.length) return
  list.forEach(allowCliPath)
  deliver({ name: 'open-with', files: list })
}

// Unpackaged, argv[1] is the entry SCRIPT — read as a document it opened the
// app's own source. Packaged there is none, so the first path IS the file.
const entryScript = () => (app.isPackaged ? null : process.argv[1])

// argv carrying only paths, which the parser cannot read — see openWithOf.
function openWithFrom(argv, cwd) {
  const parsed = cli.openWith(argv, entryScript())
  if (!parsed) return false
  routeOpenWith(parsed.files.map((p) => resolve(cwd || process.cwd(), p)))
  return true
}

export function routeCliArgv(argv, cwd, carried = null) {
  // ONLY `new snippet`, whose typed answers cannot be re-derived from argv, is
  // routed as the CLI process built it. Everything else must be re-parsed HERE,
  // because this is the only place that resolves a path against the shell's cwd
  // — carrying those verbs across skipped that, so `cd ~/work && diffbro compare
  // a.json b.json` resolved against the RUNNING app's cwd and read the wrong
  // file, or none. (Re-parsing is also wrong for the draft: second-instance
  // hands over a REORDERED argv with switches hoisted.)
  if (carried?.name === 'new-snippet') return routeCommand(carried)
  const parsed = cli.parse(argv, (p) => resolve(cwd || process.cwd(), p))
  // Before the error is reported AND before a no-op launch is dropped: both are
  // what an "Open with" hand-off looks like to the parser.
  if (!parsed.command && openWithFrom(argv, cwd)) return
  if (parsed.error) {
    process.stderr.write(`${parsed.error}\n`)
    return
  }
  routeCommand(parsed.command, cwd)
}

// Each `revision:path` side becomes a real file before the renderer hears about
// the command at all, so everything downstream sees paths and nothing else has
// to know git was involved.
async function withRevisionsResolved(command, cwd) {
  const files = []
  for (const side of command.files) {
    if (!isRevisionSide(side)) {
      files.push(side)
      continue
    }
    const res = await fileAtRevision(side, cwd || process.cwd())
    if (res.error) {
      process.stderr.write(`${t(REVISION_ERROR_KEYS[res.error] ?? 'cliErrors.not-a-repo')}\n`)
      return null
    }
    files.push(res.file)
  }
  return { ...command, files }
}

function deliverResolved(command, cwd) {
  withRevisionsResolved(command, cwd)
    .then((ready) => {
      if (!ready) return
      ready.files.forEach(allowCliPath)
      deliver(ready)
    })
    // A path the fence refuses THROWS. Without this it opened nothing, said
    // nothing, and landed in the crash log instead.
    .catch(() => process.stderr.write(`${t('cliErrors.refused')}\n`))
}

const needsGit = (command) => command?.name === 'compare' && command.files.some(isRevisionSide)

// The verbs that need something done before the renderer hears about them.
const SPECIAL = {
  // `open` with no file has nothing to tell the renderer — the window IS the
  // answer, so it never reaches deliver's pending queue.
  raise: () => void ensureMainWindow()?.focus(),
  merge: (command) => routeMerge(command, deliver),
  'clipboard-save': (command) => deliver({ ...command, text: clipboard.readText() })
}

function routeCommand(command, cwd) {
  if (needsGit(command)) return void deliverResolved(command, cwd)
  const special = SPECIAL[command?.name]
  if (special) return void special(command)
  // Vouch for the paths before the renderer asks for them: file:read honours
  // only what main has already approved.
  if (command?.name === 'open-with') return void routeOpenWith(command.files)
  if (command?.name === 'compare') command.files.forEach(allowCliPath)
  deliver(command)
}

export function registerCliIpc() {
  // The renderer announces itself, then drains anything that arrived first.
  ipcMain.on('cli:ready', (e) => {
    listener = e.sender
    if (pending) {
      e.sender.send('cli:command', pending)
      pending = null
    }
  })
  registerMergeIpc()
  ipcMain.handle('git:toolStatus', () => gitToolStatus(where()))
  ipcMain.handle('git:register', async () =>
    (await confirmed(t('dialog.gitRegister.message'), t('dialog.gitRegister.detail')))
      ? registerGitTool(where())
      : { canceled: true }
  )
  ipcMain.handle('git:unregister', () => unregisterGitTool(where()))

  // The launcher's copies of git's temp files have no other owner. Swept on quit
  // as well as launch: a crash skips will-quit, and these are repo file contents.
  sweepGitTemp(tmpdir())
  app.on('will-quit', () => sweepGitTemp(tmpdir()))
}
