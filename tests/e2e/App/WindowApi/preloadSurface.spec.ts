import type { ElectronApplication, Page } from '@playwright/test'
import { expect, skipUnlessWindowsMayShow, test } from '../../Support/fixtures.ts'

// Frozen before the preload converted to TypeScript (#291): window.api is
// exactly this in both windows, and nothing of Node reaches the page.
const FUNCTIONS = [
  'addPeer',
  'appendImageSlice',
  'backupConfig',
  'backupConfigTo',
  'browseProgram',
  'canCopyAsFile',
  'cancelMerge',
  'cancelPairing',
  'captureImage',
  'chooseProgram',
  'claudeActivity',
  'claudeApps',
  'claudeConnection',
  'clearClaudeActivity',
  'clearLog',
  'cliReady',
  'closeStream',
  'confirmPairing',
  'conflictRows',
  'connectClaudeApp',
  'copyAsFile',
  'copyImage',
  'copyKey',
  'copyText',
  'dataDirChoose',
  'dataDirGet',
  'dataDirReset',
  'dataDirReveal',
  'declineOffer',
  'decryptText',
  'decryptTextRaw',
  'demoFiles',
  'destroyRetiredKeys',
  'disableLanguage',
  'emailKey',
  'enableLanguage',
  'encryptText',
  'endMergeWalk',
  'exportDiff',
  'exportDiffFile',
  'exportKey',
  'exportSnippets',
  'findPrograms',
  'forgetImage',
  'freezeView',
  'getPathForFile',
  'gitToolStatus',
  'hashFile',
  'hashText',
  'importDiff',
  'importDiffAt',
  'importSnippets',
  'inboxDiscard',
  'inboxList',
  'inboxRead',
  'installShim',
  'isFullScreen',
  'isPackaged',
  'keepTrustedEmail',
  'listBackups',
  'logDirChoose',
  'logDirGet',
  'logDirReset',
  'logError',
  'noteMenuView',
  'mailHandoff',
  'onAppUpdated',
  'onCliCommand',
  'onFileReading',
  'onFullScreenChange',
  'onInboxChanged',
  'onLanChanged',
  'onLanItemArrived',
  'onLanItemsChanged',
  'onLanPairing',
  'onLanRevoked',
  'onMenuAction',
  'onQuickLookDismiss',
  'onQuickLookOpen',
  'onQuickLookShow',
  'onRunExit',
  'onRunOutput',
  'openClaudeLink',
  'openConflict',
  'openFile',
  'openFilePair',
  'openLink',
  'openOffer',
  'openStream',
  'openText',
  'ownFingerprint',
  'ownKeyLabel',
  'pastePairingCode',
  'peekClipboardKey',
  'pickKeyFile',
  'pruneBackups',
  'quickLookCapturingShortcut',
  'quickLookFit',
  'quickLookHide',
  'quickLookOpen',
  'quickLookPointer',
  'quickLookSetShortcut',
  'quickLookToggle',
  'quit',
  'readClipboardFiles',
  'readFile',
  'readKeyFile',
  'readLog',
  'readText',
  'registerGitTool',
  'relaunch',
  'removeShim',
  'removeTrusted',
  'renameTrusted',
  'reportIssue',
  'restoreBackup',
  'restoreConfig',
  'retiredKeyCount',
  'revealLog',
  'rotateKey',
  'runnerStatus',
  'saveImage',
  'saveMerge',
  'sealText',
  'sendToPeers',
  'setClaudeConnection',
  'setFullScreen',
  'setLocale',
  'setStartAtLogin',
  'setStopAfter',
  'sharingState',
  'shimStatus',
  'silenceSharing',
  'startAtLogin',
  'startRun',
  'stitchImage',
  'stopRun',
  'stopSharingWith',
  'storeLoad',
  'storeReveal',
  'storeSave',
  'streamedLines',
  'submitPairingCode',
  'takeConflictSide',
  'thawView',
  'toggleDevTools',
  'traySupported',
  'trustKey',
  'trustedKeys',
  'unregisterGitTool',
  'updateSharing',
  'useProgramPath',
  'vaultDecrypt',
  'vaultEncrypt',
  'waitingOffers'
]

const EXPECTED = [...FUNCTIONS.map((key) => `${key}:function`), 'appVersion:string'].toSorted()

const surfaceOf = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    Object.keys(window.api)
      .toSorted()
      .map((key) => `${key}:${typeof Reflect.get(window.api, key)}`)
  )

const nodeGlobalsOf = (page: Page): Promise<string[]> =>
  page.evaluate(() => [
    typeof Reflect.get(window, 'require'),
    typeof Reflect.get(window, 'process'),
    typeof Reflect.get(window, 'module')
  ])

async function summonLauncher(app: ElectronApplication, page: Page): Promise<Page> {
  skipUnlessWindowsMayShow('summons Quick Look')
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  return launcher
}

test('the main window is handed exactly the frozen window.api', async ({ page }) => {
  expect(await surfaceOf(page)).toEqual(EXPECTED)
})

test('the quick look window is handed the same window.api', async ({ app, page }) => {
  const launcher = await summonLauncher(app, page)
  expect(await surfaceOf(launcher)).toEqual(EXPECTED)
})

test('neither window can reach require, process or module', async ({ app, page }) => {
  const absent = ['undefined', 'undefined', 'undefined']
  expect(await nodeGlobalsOf(page)).toEqual(absent)
  const launcher = await summonLauncher(app, page)
  expect(await nodeGlobalsOf(launcher)).toEqual(absent)
})
