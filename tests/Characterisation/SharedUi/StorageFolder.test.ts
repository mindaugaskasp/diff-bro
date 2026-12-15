import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadStorageFolder } from './subject'

const settle = async (): Promise<void> => {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

const withMain = (api: object): void => {
  Reflect.set(window, 'api', api)
}

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

describe('useDataDir, the data folder', () => {
  it('starts empty and holds the folder once main answers', async () => {
    withMain({ ['dataDirGet']: vi.fn(async () => Promise.resolve({ dir: '/data' })) })
    const useStorageFolder = await loadStorageFolder()
    const folder = useStorageFolder()
    expect(folder.value).toBe('')
    await settle()
    expect(folder.value).toBe('/data')
  })

  it('asks main once, however many rows read it, and hands each the same folder', async () => {
    const askFolder = vi.fn(async () => Promise.resolve({ dir: '/data' }))
    withMain({ ['dataDirGet']: askFolder })
    const useStorageFolder = await loadStorageFolder()
    const first = useStorageFolder()
    const second = useStorageFolder()
    await settle()
    expect(useStorageFolder()).toBe(first)
    expect(second).toBe(first)
    expect(askFolder).toHaveBeenCalledOnce()
  })

  it('stays empty when main answers without a folder', async () => {
    withMain({ ['dataDirGet']: vi.fn(async () => Promise.resolve({})) })
    const folder = (await loadStorageFolder())()
    await settle()
    expect(folder.value).toBe('')
  })

  it('stays empty when main answers nothing at all', async () => {
    withMain({ ['dataDirGet']: vi.fn(async () => Promise.resolve(null)) })
    const folder = (await loadStorageFolder())()
    await settle()
    expect(folder.value).toBe('')
  })

  it('stays empty, without throwing, where the channel is missing', async () => {
    withMain({})
    const useStorageFolder = await loadStorageFolder()
    expect(() => useStorageFolder()).not.toThrow()
    await settle()
    expect(useStorageFolder().value).toBe('')
  })

  it('does not ask again once the first read found no channel', async () => {
    withMain({})
    const useStorageFolder = await loadStorageFolder()
    useStorageFolder()
    const askFolder = vi.fn(async () => Promise.resolve({ dir: '/late' }))
    withMain({ ['dataDirGet']: askFolder })
    const folder = useStorageFolder()
    await settle()
    expect(askFolder).not.toHaveBeenCalled()
    expect(folder.value).toBe('')
  })
})
