import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCommands } from '../../../../src/App/RendererProcess/Command/useCommands'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('comparing a loaded side with text', () => {
  it('opens the inputs with the loaded side kept', () => {
    const diff = useDiffStore()
    diff.receive('right', { path: '/tmp/b.txt', name: 'b.txt', content: 'B' })
    useCommands().run('compare-with-text')
    expect([diff.mode, diff.pasteRightFile?.name, diff.pasteLeftFile]).toEqual([
      'paste',
      'b.txt',
      null
    ])
  })
})
