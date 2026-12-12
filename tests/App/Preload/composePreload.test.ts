import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../src/App/Preload/composePreload'

describe('composePreload', () => {
  it('exposes each module channel under its method name', () => {
    const api = composePreload(async () => Promise.resolve(undefined))
    expect(Object.keys(api)).toEqual([
      'hashText',
      'hashFile',
      'encryptText',
      'decryptText',
      'decryptTextRaw',
      'copyText',
      'readText',
      'copyAsFile',
      'canCopyAsFile',
      'mailHandoff',
      'emailKey',
      'listBackups',
      'pruneBackups',
      'restoreBackup',
      'shimStatus',
      'installShim',
      'removeShim',
      'runnerStatus',
      'enableLanguage',
      'browseProgram',
      'chooseProgram',
      'useProgramPath',
      'findPrograms',
      'disableLanguage',
      'setStopAfter',
      'startRun',
      'stopRun',
      'claudeConnection',
      'setClaudeConnection',
      'claudeActivity',
      'clearClaudeActivity',
      'inboxList',
      'inboxRead',
      'inboxDiscard',
      'claudeApps',
      'connectClaudeApp',
      'sharingState',
      'updateSharing',
      'silenceSharing',
      'addPeer',
      'submitPairingCode',
      'cancelPairing',
      'confirmPairing',
      'pastePairingCode',
      'sendToPeers',
      'waitingOffers',
      'openOffer',
      'declineOffer',
      'stopSharingWith',
      'sealText',
      'openText',
      'saveStore',
      'storageFolder',
      'chooseStorageFolder',
      'resetStorageFolder',
      'revealStorageFolder',
      'revealStore',
      'relaunchApp',
      'backupConfig',
      'backupConfigTo',
      'copyKey',
      'destroyRetiredKeys',
      'exportDiff',
      'exportKey',
      'importDiffAt',
      'importDiff',
      'ownFingerprint',
      'ownKeyLabel',
      'peekClipboardKey',
      'pickKeyFile',
      'readKeyFile',
      'removeTrusted',
      'renameTrusted',
      'restoreConfig',
      'retiredKeyCount',
      'rotateKey',
      'trustKey',
      'keepTrustedEmail',
      'trustedKeys',
      'cancelMerge',
      'conflictRows',
      'endMergeWalk',
      'gitToolStatus',
      'openConflict',
      'registerGitTool',
      'saveMerge',
      'takeConflictSide',
      'unregisterGitTool'
    ])
  })

  it('forwards to the channel’s wire name', async () => {
    const sent: unknown[] = []
    const api = composePreload(async (name, request) => {
      sent.push([name, request])
      return Promise.resolve({ ok: true, value: {} })
    })
    await api.hashText({ text: 'abc' })
    expect(sent).toEqual([['hash:text', { text: 'abc' }]])
  })
})
