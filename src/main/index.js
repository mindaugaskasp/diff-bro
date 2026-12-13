import { stat } from 'node:fs/promises'
import { app, clipboard, dialog, ipcMain } from 'electron'
import { applyHeadlessSwitches } from '../App/Main/applyHeadlessSwitches'
import { installNetworkKillSwitch } from '../App/Main/installNetworkKillSwitch'
import { createWindow } from '../App/Main/createWindow'
import { installMenu } from '../App/Main/installMenu'
import { VAULT } from '../App/Main/vault'
import { BACKUP_OFFER } from '../App/Main/backupOffer'
import { COMPARISON } from '../App/Main/comparison'
import { IMAGE_EXPORT } from '../App/Main/imageExport'
import { batchOpenFiles, hashBuffer, hashFile } from '../Modules/Comparison/index'
import { startModules } from '../App/Main/startModules'
import { SHARING } from '../App/Main/sharing'
import { BACKUP_ARCHIVE } from '../App/Main/backupArchive'
import { mailLent } from '../App/Main/mailLent'
import { SNIPPETS } from '../App/Main/snippets'
import { LAUNCHER } from '../App/Main/launcher'
import { ensureMainWindow } from '../App/Main/ensureMainWindow'
import { startQuickLook } from '../App/Main/startQuickLook'
import { toggleQuickLook } from '../App/Main/toggleQuickLook'
import { APP_TRAY } from '../App/Main/appTray'
import { shouldStartHidden } from '../App/Main/shouldStartHidden'
import { appendLog } from '../App/Main/appendLog'
import { installCrashHooks } from '../App/Main/installCrashHooks'
import { CLI } from '../App/Main/cli'
import { MERGE } from '../App/Main/merge'
import { CLI_ROUTE } from '../App/Main/cliRoute'
import { MAIN_LOCALE } from '../App/Main/mainLocale'
import { t } from '../App/Main/t'
import { startMcp } from '../App/Main/startMcp'
import { claudeLent } from '../App/Main/claudeLent'
import { lanLent } from '../App/Main/lanLent'
import { runSteps } from '../App/Main/runSteps'
import { isDebugLaunch } from '../App/Main/isDebugLaunch'
import { runnerLent } from '../App/Main/runnerLent'
import { watchForBundleUpdate } from '../App/Main/watchForBundleUpdate'

const OPEN_FILE_BATCH_MS = 150

applyHeadlessSwitches() // must precede app ready, while the command line is mutable
installCrashHooks()

// `diffbro help` and a malformed command answer in the TERMINAL: they print and
// exit before any window is made and before the single-instance lock is touched,
// so asking what a command does never raises the app over what you were doing.
const cold = CLI.parse(process.argv)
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
  ? CLI.openWith(process.argv, app.isPackaged ? null : process.argv[1])
  : null

if (cold.command?.name === 'help') {
  const { text, isKnown } = CLI.help(cold.command.topic)
  process.stdout.write(`${text}\n`)
  app.exit(isKnown ? 0 : 1)
} else if (cold.error && !coldOpenWith) {
  process.stderr.write(`${cold.error}\n\n${CLI.usage()}\n`)
  app.exit(1)
}

// `new snippet` is asked for HERE, in the CLI process, before the lock decides
// whether we are the app or a messenger for one already running. The prompt is
// async, so the whole launch is sequenced behind it — nothing else may run
// while the reader is being asked anything.
async function askForDraft() {
  if (cold.command?.name !== 'new-snippet') return null
  cold.command.draft = await CLI.askForDraft(cold.command.flags, () => VAULT.storeText('snippets'))
  if (!cold.command.draft) {
    process.stderr.write(`${t('cliPrompt.nothingToSave')}\n`)
    app.exit(1)
    return null
  }
  // Via a FILE, never the single-instance payload: Chromium's POSIX singleton
  // mis-sizes that buffer, and a body with whitespace and any character above
  // U+00FF killed the app it was handed to. Only the path travels.
  const path = CLI.stageDraft(cold.command.draft)
  // The confirmation is the OUTPUT, so it is the one thing on stdout.
  process.stdout.write(`${CLI.handoffLine(cold.command.draft)}\n`)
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
    const draft = CLI.takeDraft(additionalData?.draftPath)
    CLI_ROUTE.routeCliArgv(argv, cwd, draft ? { name: 'new-snippet', draft } : null)
  })

  app.whenReady().then(() => startApp(draftPath))
}

const named = (steps) => steps.map((step) => [step.name, step])

const LENT = {
  ipcMain,
  appendLog,
  hashBuffer,
  hashFile,
  stat,
  vault: VAULT,
  sharing: SHARING,
  merge: MERGE,
  snippets: SNIPPETS,
  comparison: COMPARISON,
  imageExport: IMAGE_EXPORT,
  dialog,
  clipboard,
  app
}
// Sharing on the local network opens its sockets later, in its own step.
let startLanSharing = () => {}
const registerModules = () => {
  const { backup, lan } = startModules({
    ...LENT,
    cli: CLI,
    cliReady: CLI_ROUTE.rendererReady,
    runner: runnerLent,
    claude: claudeLent,
    lan: lanLent,
    mail: mailLent,
    translate: t
  })
  startLanSharing = lan.start
  BACKUP_ARCHIVE.lend(backup)
  BACKUP_OFFER.lend(() => backup.backupIfDue())
}
// git's leftovers are swept as main starts listening, and again on quit.
const sweepGitLeftovers = () => CLI_ROUTE.keepLeftoversSwept()
const IPC_STEPS = named([sweepGitLeftovers, registerModules])

// Every main window, not just the first: without this the hidden launcher
// keeps a window alive and blocks quit.
function openMainWindow(opts) {
  const w = createWindow(opts)
  APP_TRAY.attachCloseToTray(w, () => VAULT.settings().closeToTray)
  w.on('closed', LAUNCHER.destroy)
  return w
}

function windowSteps(draftPath) {
  return [
    // A login-item launch (`--hidden`) comes up in the tray: signing in should
    // not throw a window at you. It is still BUILT, so the shortcut and the CLI
    // have something to raise.
    ['window', () => openMainWindow({ show: !shouldStartHidden(process.argv) })],
    // After startQuickLook, which is what hands ensureMainWindow the way to
    // build one — the tray's Open would otherwise have nothing to call in the
    // moment between.
    ['quickLook', () => startQuickLook(openMainWindow, VAULT.settings()?.quickLookShortcut)],
    ['tray', () => APP_TRAY.install({ openMainWindow: () => ensureMainWindow(), toggleQuickLook })],
    ['lan', () => startLanSharing()],
    // We WON the lock, so the draft never left this process — the file written
    // for the losing case is ours to remove. The sweep is for crash leftovers,
    // and only takes what is old enough not to belong to a live CLI.
    ['draft', () => CLI.discardDraft(draftPath)],
    ['draftSweep', () => CLI.sweepDrafts()],
    // A cold `diffbro …`: this process IS the launch, so its own argv carries
    // the command. It waits for the renderer to announce itself.
    ['cli', () => CLI_ROUTE.routeCliArgv(process.argv, process.cwd(), cold.command)],
    // Drain what arrived early; deliver() still queues until the renderer is up.
    ['openWith', drainOpenWith],
    ['activate', () => app.on('activate', ensureMainWindow)]
  ]
}

function drainOpenWith() {
  handOverFile = batchOpenFiles(CLI_ROUTE.routeOpenWith, OPEN_FILE_BATCH_MS)
  if (openedBeforeReady.length) CLI_ROUTE.routeOpenWith(openedBeforeReady.splice(0))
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
      ['locale', () => MAIN_LOCALE.chosen(VAULT.settings().locale)], // before installMenu: it builds from this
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
app.on('before-quit', APP_TRAY.markQuitting)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
