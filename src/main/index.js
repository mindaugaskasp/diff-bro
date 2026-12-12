import { stat } from 'node:fs/promises'
import { app, clipboard, dialog, ipcMain } from 'electron'
import { applyHeadlessSwitches, installNetworkKillSwitch } from './security'
import { createWindow } from './window'
import { registerAppDataIpc } from './appData'
import { registerDemoIpc } from './demoFiles'
import { registerQuickLookFocusIpc } from './quickLookFocus'
import { registerPresentationIpc } from './presentation'
import { installMenu, registerMenuIpc } from './menu'
import { registerVaultIpc } from './vault'
import { registerFileIpc } from './files'
import { registerStreamedDiffIpc } from './streamedDiff'
import { registerDiffImageIpc } from './diffImage'
import { hashBuffer, hashFile } from './hashing'
import * as kdf from './kdf'
import { startModules } from '../App/Main/startModules'
import * as appData from './appData'
import { readSettings, readSnippetStore, setBackupHook } from './appData'
import { lendBackup, registerShareIpc } from './share'
import { mailLent } from './mail'
import { registerKeyExchangeIpc } from './keyExchange'
import { registerSnippetIpc } from './snippets'
import { ensureMainWindow, registerQuickLook, destroyQuickLook, toggleQuickLook } from './quickLook'
import { attachCloseToTray, installTray, markQuitting, registerTrayIpc } from './tray'
import { startsHidden } from './trayCore'
import { registerLinkIpc } from './links'
import { appendLog, installCrashHooks, registerLoggerIpc } from './logger'
import { cli, registerCliIpc, routeCliArgv, routeOpenWith } from './cliRoute'
import { loadLocale, t } from './i18n'
import { startMcp } from './mcp'
import { claudeLent } from './claude'
import { lanLent } from './lan/lanIpc'
import { runSteps } from './startSteps'
import { isDebugLaunch } from './launchGuard'
import { reportWhenSmokeTested } from './smoke'
import { runnerLent } from './runner'
import { watchForBundleUpdate } from './bundleUpdate'
import { batchOpenFiles } from './openFileBatch'

const OPEN_FILE_BATCH_MS = 150

applyHeadlessSwitches() // must precede app ready, while the command line is mutable
installCrashHooks()

// `diffbro help` and a malformed command answer in the TERMINAL: they print and
// exit before any window is made and before the single-instance lock is touched,
// so asking what a command does never raises the app over what you were doing.
const cold = cli.parse(process.argv)
// `open-file` fires BEFORE whenReady on the launch it caused, so a handler
// installed in startApp misses exactly that launch. Bound here, buffered.
const openedBeforeReady = []
let handOverFile = (path) => openedBeforeReady.push(path)
app.on('open-file', (event, path) => {
  event.preventDefault()
  handOverFile(path)
})

// Paths with no verb are an "Open with", not a broken command: reported as an
// error this exits(1) before a window exists.
const coldOpenWith = cold.error
  ? cli.openWith(process.argv, app.isPackaged ? null : process.argv[1])
  : null

if (cold.command?.name === 'help') {
  const { text, isKnown } = cli.help(cold.command.topic)
  process.stdout.write(`${text}\n`)
  app.exit(isKnown ? 0 : 1)
} else if (cold.error && !coldOpenWith) {
  process.stderr.write(`${cold.error}\n\n${cli.usage()}\n`)
  app.exit(1)
}

// `new snippet` is asked for HERE, in the CLI process, before the lock decides
// whether we are the app or a messenger for one already running. The prompt is
// async, so the whole launch is sequenced behind it — nothing else may run
// while the reader is being asked anything.
async function askForDraft() {
  if (cold.command?.name !== 'new-snippet') return null
  cold.command.draft = await cli.askForDraft(cold.command.flags, readSnippetStore)
  if (!cold.command.draft) {
    process.stderr.write(`${t('cliPrompt.nothingToSave')}\n`)
    app.exit(1)
    return null
  }
  // Via a FILE, never the single-instance payload: Chromium's POSIX singleton
  // mis-sizes that buffer, and a body with whitespace and any character above
  // U+00FF killed the app it was handed to. Only the path travels.
  const path = cli.stageDraft(cold.command.draft)
  // The confirmation is the OUTPUT, so it is the one thing on stdout.
  process.stdout.write(`${cli.handoffLine(cold.command.draft)}\n`)
  return path
}

// Single instance. When a newer build is launched over a running one (no
// auto-updater by design), the loser's version differs, so the running instance
// relaunches from its now-replaced path to pick up the update rather than
// leaving the stale UI on screen.
const logCli = (message, context) => appendLog({ source: 'cli', level: 'info', message, context })

async function boot() {
  const draftPath = await askForDraft()
  if (!app.requestSingleInstanceLock({ version: app.getVersion(), draftPath })) {
    // Quitting the instant the lock is lost raced the payload out of the door:
    // the owner intermittently never saw `second-instance`, and the draft was
    // dropped. A tick lets the singleton finish handing over before we go.
    logCli('lock lost, handing over to the running app')
    setTimeout(() => app.quit(), 150)
    return
  }
  reportWhenSmokeTested()
  // A `diffbro …` launch is a second instance: the lock hands us its argv and
  // cwd, so the command runs here rather than starting a second app.
  app.on('second-instance', (_event, argv, cwd, additionalData) => {
    logCli('second launch received', { args: argv.length })
    if (additionalData?.version && additionalData.version !== app.getVersion()) {
      app.relaunch()
      app.exit(0)
      return
    }
    ensureMainWindow()
    // The draft was typed in the OTHER process and cannot be re-parsed out of a
    // command line it was never on, so it arrives as a file beside argv.
    const draft = cli.takeDraft(additionalData?.draftPath)
    routeCliArgv(argv, cwd, draft ? { name: 'new-snippet', draft } : null)
  })

  app.whenReady().then(() => startApp(draftPath))
}

const named = (steps) => steps.map((step) => [step.name, step])

const LENT = { ipcMain, appendLog, hashBuffer, hashFile, stat, kdf, dialog, clipboard, app }
// Sharing on the local network opens its sockets later, in its own step.
let startLanSharing = () => {}
const registerModules = () => {
  const { backup, lan } = startModules({
    ...LENT,
    cli,
    runner: runnerLent,
    claude: claudeLent,
    lan: lanLent,
    mail: mailLent,
    storage: appData,
    translate: t
  })
  startLanSharing = lan.start
  lendBackup(backup)
  setBackupHook(() => backup.backupIfDue())
}
const EARLY_IPC_STEPS = named([
  registerAppDataIpc,
  registerDemoIpc,
  registerQuickLookFocusIpc,
  registerPresentationIpc
])

const IPC_STEPS = named([
  registerMenuIpc,
  registerVaultIpc,
  registerFileIpc,
  registerStreamedDiffIpc,
  registerDiffImageIpc,
  registerShareIpc,
  registerKeyExchangeIpc,
  registerSnippetIpc,
  registerLoggerIpc,
  registerLinkIpc,
  registerCliIpc,
  registerTrayIpc,
  registerModules
])

// Every main window, not just the first: without this the hidden launcher
// keeps a window alive and blocks quit.
function openMainWindow(opts) {
  const w = createWindow(opts)
  attachCloseToTray(w)
  w.on('closed', destroyQuickLook)
  return w
}

function windowSteps(draftPath) {
  return [
    // A login-item launch (`--hidden`) comes up in the tray: signing in should
    // not throw a window at you. It is still BUILT, so the shortcut and the CLI
    // have something to raise.
    ['window', () => openMainWindow({ show: !startsHidden(process.argv) })],
    // After registerQuickLook, which is what hands ensureMainWindow the way to
    // build one — the tray's Open would otherwise have nothing to call in the
    // moment between.
    ['quickLook', () => registerQuickLook(openMainWindow)],
    ['tray', () => installTray({ openMainWindow: () => ensureMainWindow(), toggleQuickLook })],
    ['lan', () => startLanSharing()],
    // We WON the lock, so the draft never left this process — the file written
    // for the losing case is ours to remove. The sweep is for crash leftovers,
    // and only takes what is old enough not to belong to a live CLI.
    ['draft', () => cli.discardDraft(draftPath)],
    ['draftSweep', () => cli.sweepDrafts()],
    // A cold `diffbro …`: this process IS the launch, so its own argv carries
    // the command. It waits for the renderer to announce itself.
    ['cli', () => routeCliArgv(process.argv, process.cwd(), cold.command)],
    // Drain what arrived early; deliver() still queues until the renderer is up.
    ['openWith', drainOpenWith],
    ['activate', () => app.on('activate', ensureMainWindow)]
  ]
}

function drainOpenWith() {
  handOverFile = batchOpenFiles(routeOpenWith, OPEN_FILE_BATCH_MS)
  if (openedBeforeReady.length) routeOpenWith(openedBeforeReady.splice(0))
}

const logStepFailure = (name, err) =>
  appendLog({
    source: 'main',
    message: `Startup step ${name} failed: ${err?.message ?? err}`,
    stack: err?.stack
  })

function startApp(draftPath) {
  // Not a step: if the kill switch fails, nothing else may run.
  installNetworkKillSwitch()
  runSteps(
    [
      ...EARLY_IPC_STEPS,
      ['locale', () => loadLocale(readSettings().locale)], // before installMenu: it builds from this
      ['menu', installMenu],
      ...IPC_STEPS,
      ['bundleUpdate', watchForBundleUpdate],
      ...windowSteps(draftPath)
    ],
    logStepFailure
  )
}

// DevTools would drive the renderer and window.api with it; e2e runs unpackaged and needs the port.
if (app.isPackaged && isDebugLaunch((name) => app.commandLine.hasSwitch(name))) app.exit(1)
else if (cold.command?.name === 'mcp') startMcp()
else boot()

// Every route out of the app passes through here first, so the close handler
// knows this one is a real quit and lets the window go (see trayCore).
app.on('before-quit', markQuitting)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
