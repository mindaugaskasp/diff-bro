import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { type LegacyMain, startModules } from '../../../src/App/Main/startModules'
import { idleLegacyMain } from './idleLegacyMain'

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

  it('logs nothing for a malformed request', async () => {
    const { legacy, listeners, logged } = legacyMain(sha256Only)
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 7 })).rejects.toThrow('bad-request')
    expect(logged).toEqual([])
  })
})
