import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { installMain, removeMain, settle } from './desk'
import { loadCopyAsFile, useCopyAsFile } from './subject'

type CopyChannel = (name: string, content: string) => Promise<object | undefined>

const copied = { channel: vi.fn<CopyChannel>() }

beforeEach(() => {
  setActivePinia(createPinia())
  copied.channel = vi.fn<CopyChannel>(async (name) => Promise.resolve({ ok: true, name }))
  installMain({ copyAsFile: copied.channel })
})
afterEach(() => {
  removeMain()
})

// Whether a fresh window offers Copy as file, once main has answered.
async function isOfferedWhen(channels: object): Promise<boolean> {
  installMain(channels)
  const useFresh = await loadCopyAsFile()
  const { supported } = useFresh()
  await settle()
  return supported.value
}

describe('whether a file can be copied', () => {
  it('is offered until main says otherwise, and where it says yes', async () => {
    expect(await isOfferedWhen({ canCopyAsFile: async () => Promise.resolve(true) })).toBe(true)
    expect(await isOfferedWhen({})).toBe(true)
  })

  it('is not offered where main says no, or cannot say', async () => {
    expect(await isOfferedWhen({ canCopyAsFile: async () => Promise.resolve(false) })).toBe(false)
    expect(
      await isOfferedWhen({ canCopyAsFile: async () => Promise.reject(new Error('gone')) })
    ).toBe(false)
  })

  it('is asked once per window, and the answer is shared', async () => {
    const canCopy = vi.fn<() => Promise<boolean>>(async () => Promise.resolve(false))
    installMain({ canCopyAsFile: canCopy })
    const useFresh = await loadCopyAsFile()
    const first = useFresh()
    const second = useFresh()
    await settle()
    expect([canCopy.mock.calls.length, first.supported.value, second.supported]).toEqual([
      1,
      false,
      first.supported
    ])
  })
})

describe('copying as a file', () => {
  it('hands the name and the text to main and says where it went', async () => {
    const isLanded = await useCopyAsFile().copyFile({ name: 'notes.md', content: '# Notes' })
    expect(isLanded).toBe(true)
    expect(copied.channel).toHaveBeenCalledWith('notes.md', '# Notes')
    expect(useDiffStore().notice).toBe('notes.md copied as a file — paste it where you need it.')
  })

  it('says a refusal it was handed, and copies nothing', async () => {
    const isLanded = await useCopyAsFile().copyFile({ error: 'Nothing to copy.' })
    expect([isLanded, useDiffStore().notice]).toEqual([false, 'Nothing to copy.'])
    expect(copied.channel).not.toHaveBeenCalled()
  })

  it('says so when main could not copy it, or gave no answer', async () => {
    copied.channel.mockResolvedValueOnce({ ok: false })
    const isRefused = await useCopyAsFile().copyFile({ name: 'a.txt', content: 'a' })
    expect([isRefused, useDiffStore().notice]).toEqual([false, 'Could not copy that as a file.'])
    useDiffStore().notice = null
    copied.channel.mockResolvedValueOnce(undefined)
    const isUnanswered = await useCopyAsFile().copyFile({ name: 'a.txt', content: 'a' })
    expect([isUnanswered, useDiffStore().notice]).toEqual([false, 'Could not copy that as a file.'])
  })

  it('counts only a plain yes as landed', async () => {
    copied.channel.mockResolvedValueOnce({ ok: 'yes', name: 'a.txt' })
    const isLanded = await useCopyAsFile().copyFile({ name: 'a.txt', content: 'a' })
    expect([isLanded, useDiffStore().notice]).toEqual([
      false,
      'a.txt copied as a file — paste it where you need it.'
    ])
  })
})
