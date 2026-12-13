import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tabContents } from '../../../src/Modules/Tabs/renderer'
import { installMain, removeMain } from './desk'
import { saveTabAsFile } from './subject'

interface Exported {
  text: string
  name: string
  format: string
}

const main = { exportDiffFile: vi.fn<(asked: Exported) => Promise<object>>() }

beforeEach(() => {
  main.exportDiffFile = vi.fn<(asked: Exported) => Promise<object>>(async () =>
    Promise.resolve({ ok: true, path: '/work/notes.md' })
  )
  installMain({ exportDiffFile: main.exportDiffFile })
})
afterEach(() => {
  tabContents.unregister('tab-1')
  removeMain()
})

const mountTab = (shown: {
  name: string
  content: string
  language: string
  isSecret?: boolean
}): void => {
  tabContents.register('tab-1', () => ({
    isSecret: false,
    snippetId: null,
    ...shown
  }))
}

describe('Save Snippet as File', () => {
  it('writes the text the tab shows now through main’s save dialog, and answers main’s answer', async () => {
    mountTab({ name: 'Release notes', content: '# Notes', language: 'markdown' })
    const answer = await saveTabAsFile('tab-1')
    expect(main.exportDiffFile).toHaveBeenCalledWith({
      text: '# Notes',
      name: 'Release-notes.md',
      format: 'text'
    })
    expect(answer).toEqual({ ok: true, path: '/work/notes.md' })
  })

  it('answers nothing for a tab that is not mounted', async () => {
    expect(await saveTabAsFile('tab-gone')).toBeNull()
    expect(main.exportDiffFile).not.toHaveBeenCalled()
  })

  it('refuses an empty snippet before main is asked', async () => {
    mountTab({ name: 'Blank', content: '', language: 'plaintext' })
    expect(await saveTabAsFile('tab-1')).toEqual({ error: 'empty' })
    expect(main.exportDiffFile).not.toHaveBeenCalled()
  })

  it('names an untitled snippet "snippet", by its language', async () => {
    mountTab({ name: '', content: 'print(1)', language: 'python' })
    await saveTabAsFile('tab-1')
    expect(main.exportDiffFile).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'snippet.py' })
    )
  })

  // Corrected with the conversion: the legacy code read a field a mounted
  // tab does not have, and wrote a secret snippet's text to disk.
  it('refuses a tab mounted as secret, and writes nothing', async () => {
    mountTab({ name: 'Keys', content: 'hunter2', language: 'plaintext', isSecret: true })
    expect(await saveTabAsFile('tab-1')).toEqual({ error: 'secret' })
    expect(main.exportDiffFile).not.toHaveBeenCalled()
  })
})
