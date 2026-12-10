import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { type LegacyMain, startModules } from '../../../src/App/Main/startModules'

type Listener = (event: unknown, request: unknown) => Promise<unknown>

function legacyMain(hashBuffer: LegacyMain['hashBuffer']): {
  legacy: LegacyMain
  listeners: Map<string, Listener>
  logged: Parameters<LegacyMain['appendLog']>[0][]
} {
  const listeners = new Map<string, Listener>()
  const logged: Parameters<LegacyMain['appendLog']>[0][] = []
  const legacy: LegacyMain = {
    ipcMain: {
      handle: (name, listener): void => {
        listeners.set(name, listener)
      }
    },
    appendLog: (entry) => logged.push(entry),
    hashBuffer
  }
  return { legacy, listeners, logged }
}

const sha256Only = (bytes: Uint8Array): Record<string, string> => ({
  sha256: createHash('sha256').update(bytes).digest('hex')
})

describe('startModules', () => {
  it('registers every module channel on the legacy ipcMain', () => {
    const { legacy, listeners } = legacyMain(sha256Only)
    startModules(legacy)
    expect([...listeners.keys()]).toEqual(['hash:text'])
  })

  it('hashes the text as UTF-8 bytes', async () => {
    const { legacy, listeners } = legacyMain(sha256Only)
    startModules(legacy)
    await expect(listeners.get('hash:text')?.({}, { text: 'é' })).resolves.toMatchObject({
      ok: true,
      value: { sha256: createHash('sha256').update(Buffer.from('é', 'utf8')).digest('hex') }
    })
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
