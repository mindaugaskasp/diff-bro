import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { type LegacyMain, startModules } from '../../../src/App/MainProcess/startModules'
import { launcherFocus } from '../../../src/Modules/QuickLook/index'
import { defineChannel } from '../../../src/Shared/Ipc/defineChannel'
import { resultSchema } from '../../../src/Shared/Ipc/resultSchema'
import { syncRoute } from '../../../src/Shared/Ipc/syncRoute'
import { ok } from '../../../src/Shared/Kernel/ok'
import { z } from '../../../src/Shared/Kernel/z'
import { idleLegacyMain } from './Legacy/idleLegacyMain'

type Listener = (event: unknown, request: unknown) => Promise<unknown>

function legacyMain(hashBuffer: LegacyMain['hashBuffer']): {
  legacy: LegacyMain
  listeners: Map<string, Listener>
  logged: Parameters<LegacyMain['appendLog']>[0][]
  asked: unknown[]
} {
  const listeners = new Map<string, Listener>()
  const logged: Parameters<LegacyMain['appendLog']>[0][] = []
  const asked: unknown[] = []
  const legacy: LegacyMain = {
    ...idleLegacyMain(),
    ipcMain: {
      handle: (name, listener): void => {
        listeners.set(name, listener)
      }
    },
    appendLog: (entry) => logged.push(entry),
    hashBuffer,
    hashFile: () => Promise.resolve({ md5: 'file-md5' }),
    stat: () => Promise.resolve({ size: 7 }),
    dialog: {
      showOpenDialog: (options) => {
        asked.push(options)
        return Promise.resolve({ canceled: false, filePaths: ['/picked/notes.txt', '/second'] })
      }
    },
    translate: (key) => `translated ${key}`
  }
  return { legacy, listeners, logged, asked }
}

const sha256Only = (bytes: Uint8Array): Record<string, string> => ({
  sha256: createHash('sha256').update(bytes).digest('hex')
})

describe('startModules', () => {
  it('registers every module channel on the legacy ipcMain', () => {
    const { legacy, listeners } = legacyMain(sha256Only)
    startModules(legacy)
    expect([...listeners.keys()]).toEqual([
      'hash:text',
      'hash:file',
      'crypto:encryptText',
      'crypto:decryptText',
      'crypto:decryptTextRaw',
      'clipboard:write',
      'clipboard:read',
      'clipboard:writeFile',
      'clipboard:canWriteFile',
      'mail:handoff',
      'mail:keyHandoff',
      'link:openClaude',
      'link:open',
      'log:error',
      'log:read',
      'log:clear',
      'log:reveal',
      'log:getDir',
      'log:chooseDir',
      'log:resetDir',
      'tray:supported',
      'app:startAtLogin',
      'app:setStartAtLogin',
      'quicklook:toggle',
      'quicklook:setShortcut',
      'quicklook:hide',
      'quicklook:open',
      'quicklook:fit',
      'quicklook:pointer',
      'app:toggleDevTools',
      'app:quit',
      'app:reportIssue',
      'app:isPackaged',
      'app:setLocale',
      'app:noteMenuView',
      'window:fullscreen-state',
      'demo:files',
      'backup:list',
      'backup:prune',
      'backup:restore',
      'run:status',
      'run:enable',
      'run:change',
      'run:choose',
      'run:usePath',
      'run:findAgain',
      'run:disable',
      'run:setStopAfter',
      'run:start',
      'run:stop',
      'claude:connection',
      'claude:setConnection',
      'claude:activity',
      'claude:clearActivity',
      'inbox:list',
      'inbox:read',
      'inbox:discard',
      'claude:apps',
      'claude:connectApp',
      'lan:state',
      'lan:update',
      'lan:silence',
      'lan:add',
      'lan:submitCode',
      'lan:cancel',
      'lan:confirm',
      'lan:pasteCode',
      'lan:send',
      'lan:items',
      'lan:openItem',
      'lan:declineItem',
      'lan:stopSharing'
    ])
  })

  it('hashes the text as UTF-8 bytes', async () => {
    const { legacy, listeners } = legacyMain(sha256Only)
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 'é' })).resolves.toMatchObject({
      ok: true,
      value: { sha256: createHash('sha256').update(Buffer.from('é', 'utf8')).digest('hex') }
    })
  })

  it('shows the legacy picker under a translated title and hashes its first path', async () => {
    const { legacy, listeners, asked } = legacyMain(sha256Only)
    startModules(legacy)
    await expect(listeners.get('hash:file')?.({}, {})).resolves.toEqual({
      ok: true,
      value: {
        name: 'notes.txt',
        size: 7,
        digests: { md5: 'file-md5', sha1: '', sha256: '', sha512: '', crc32: '' }
      }
    })
    expect(asked).toEqual([{ title: 'translated dialog.checksumFile', properties: ['openFile'] }])
  })

  it("refuses a blob whose recorded cost the vault's key deriver finds out of bounds", async () => {
    const { legacy, listeners } = legacyMain(sha256Only)
    startModules(legacy)
    const envelope = {
      format: 'diffbro-textcrypt/1',
      algo: 'aes-256-gcm',
      kdf: { N: 3, r: 1, p: 1 },
      salt: '',
      iv: '',
      ciphertext: '',
      tag: ''
    }
    const blob = Buffer.from(JSON.stringify(envelope)).toString('base64')
    await expect(
      listeners.get('crypto:decryptText')?.({}, { blob, passphrase: 'pw' })
    ).resolves.toEqual({ ok: false, error: 'invalid-blob' })
  })

  it('logs a fault with its channel and keeps its message on this side', async () => {
    const { legacy, listeners, logged } = legacyMain(() => {
      throw new Error('disk on fire')
    })
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 'abc' })).rejects.toThrow(
      new Error('internal-error: hash:text')
    )
    expect(logged).toHaveLength(1)
    expect(logged[0]).toMatchObject({
      source: 'main',
      message: 'Channel hash:text failed: disk on fire'
    })
  })

  it('logs a thrown non-error by its text, with no stack', async () => {
    const { legacy, listeners, logged } = legacyMain(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- a legacy implementation may throw anything
      throw 'disk on fire'
    })
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 'abc' })).rejects.toThrow(
      'internal-error: hash:text'
    )
    expect(logged).toEqual([
      { source: 'main', message: 'Channel hash:text failed: disk on fire', stack: undefined }
    ])
  })

  it('logs nothing for a malformed request', async () => {
    const { legacy, listeners, logged } = legacyMain(sha256Only)
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 7 })).rejects.toThrow('bad-request')
    expect(logged).toEqual([])
  })

  it('refuses a request no window of the app sent, before its schema reads it', async () => {
    const { legacy, listeners, logged } = legacyMain(sha256Only)
    const refused: unknown[] = []
    startModules({ ...legacy, isOwnFrame: (event) => refused.push(event) < 0 })
    const stranger = { senderFrame: null }
    await expect(listeners.get('hash:text')?.(stranger, { text: 'abc' })).rejects.toThrow(
      'bad-request: hash:text'
    )
    await expect(listeners.get('hash:text')?.(stranger, { text: 7 })).rejects.toThrow('bad-request')
    expect(refused).toEqual([stranger, stranger])
    expect(logged).toEqual([])
  })

  it('answers a stranger’s waited-on channel with nothing, and hears none of its messages', () => {
    const { legacy } = legacyMain(sha256Only)
    const listeners = new Map<string, (event: object, request: unknown) => void>()
    const waited = defineChannel({
      name: 'test:waited',
      method: 'waited',
      request: z.string(),
      response: resultSchema(z.string(), z.never())
    })
    const ready: unknown[] = []
    startModules({
      ...legacy,
      isOwnFrame: () => false,
      cliReady: (sender) => ready.push(sender),
      ipcMain: {
        ...legacy.ipcMain,
        on: (name, listener): void => {
          listeners.set(name, listener)
        }
      },
      vault: { ...legacy.vault, syncRoutes: [syncRoute(waited, (asked) => ok(`${asked}!`))] }
    })
    const event: { returnValue?: unknown } = {}
    listeners.get('test:waited')?.(event, 'hi')
    expect(event.returnValue).toBeNull()
    listeners.get('quicklook:capturing-shortcut')?.({ sender: {} }, true)
    expect(launcherFocus.isCapturing()).toBe(false)
    listeners.get('cli:ready')?.({ sender: {} }, null)
    expect(ready).toEqual([])
  })

  // Shared/Ipc has no form for a message main never answers; the one there is
  // is wired in this adapter.
  it('listens for the settings saying a new shortcut is being captured', () => {
    const { legacy } = legacyMain(sha256Only)
    const messages = new Map<string, (event: object, request: unknown) => void>()
    startModules({
      ...legacy,
      ipcMain: {
        ...legacy.ipcMain,
        on: (name, listener): void => {
          messages.set(name, listener)
        }
      }
    })
    const gone: (() => void)[] = []
    const page = { once: (_event: string, forget: () => void): number => gone.push(forget) }
    messages.get('quicklook:capturing-shortcut')?.({ sender: page }, true)
    expect(launcherFocus.isCapturing()).toBe(true)
    for (const forget of gone) forget()
    expect(launcherFocus.isCapturing()).toBe(false)
  })

  it('answers a channel a window waits on through the event it was sent with', () => {
    const { legacy } = legacyMain(sha256Only)
    const listeners = new Map<string, (event: object, request: unknown) => void>()
    const waited = defineChannel({
      name: 'test:waited',
      method: 'waited',
      request: z.string(),
      response: resultSchema(z.string(), z.never())
    })
    startModules({
      ...legacy,
      ipcMain: {
        ...legacy.ipcMain,
        on: (name, listener): void => {
          listeners.set(name, listener)
        }
      },
      vault: { ...legacy.vault, syncRoutes: [syncRoute(waited, (asked) => ok(`${asked}!`))] }
    })
    const event: { returnValue?: unknown } = {}
    listeners.get('test:waited')?.(event, 'hi')
    expect(event.returnValue).toEqual({ ok: true, value: 'hi!' })
  })
})
