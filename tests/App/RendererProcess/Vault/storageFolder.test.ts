import { afterEach, describe, expect, it, vi } from 'vitest'
import { storageFolder } from '../../../../src/App/RendererProcess/Vault/storageFolder'
import type { FolderMove } from '../../../../src/App/RendererProcess/Vault/useStorageFolderMove'

const moves = vi.hoisted((): { asked: string[] } => ({ asked: [] }))

vi.mock('../../../../src/App/RendererProcess/Vault/useStorageFolderMove', () => ({
  useStorageFolderMove: (): FolderMove => ({
    choose: async (): Promise<void> => {
      moves.asked.push('choose')
      return Promise.resolve()
    },
    reset: async (): Promise<void> => {
      moves.asked.push('reset')
      return Promise.resolve()
    }
  })
}))

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
  moves.asked.length = 0
})

describe('the data folder, bound to main', () => {
  it('asks main where the data lives, keeping only the folder and whether it is the default', async () => {
    Reflect.set(window, 'api', {
      dataDirGet: async () => Promise.resolve({ dir: '/data', isDefault: false, extra: 'x' })
    })
    await expect(storageFolder.place()).resolves.toStrictEqual({ dir: '/data', isDefault: false })
  })

  it.each([
    ['no answer', null],
    ['no folder', { isDefault: true }],
    ['a folder that is not text', { dir: 7, isDefault: true }],
    ['no word on the default', { dir: '/data' }]
  ])('is null where main gave %s', async (_what, answer) => {
    Reflect.set(window, 'api', { dataDirGet: async () => Promise.resolve(answer) })
    await expect(storageFolder.place()).resolves.toBeNull()
  })

  it('moves and resets through the move that restarts the app', async () => {
    await storageFolder.choose()
    await storageFolder.reset()
    expect(moves.asked).toEqual(['choose', 'reset'])
  })

  it('reveals the folder by asking main, naming no path', () => {
    const reveal = vi.fn(async () => Promise.resolve({ ok: true }))
    Reflect.set(window, 'api', { dataDirReveal: reveal })
    storageFolder.reveal()
    expect(reveal).toHaveBeenCalledWith()
  })
})
