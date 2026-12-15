import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useKeptTextViewer } from '../../../../src/App/RendererProcess/Comparison/useKeptTextViewer'
import { useMergeStore } from '../../../../src/App/RendererProcess/Merge/useMergeStore'

const TEXTS = { left: { name: 'a.txt', content: 'a' }, right: { name: 'b.txt', content: 'b' } }
const BLANK = { left: null, right: null }

beforeEach(() => {
  setActivePinia(createPinia())
})

function keeping(): { snippet: ReturnType<typeof ref<string>>; isKept: () => boolean } {
  const snippet = ref('')
  const kept = useKeptTextViewer(() => snippet.value)
  return { snippet, isKept: () => kept.value }
}

describe('the text comparison behind a snippet tab', () => {
  it('stays while a snippet tab comes in front of it in the same tick', async () => {
    Object.assign(useDiffStore(), TEXTS)
    const { snippet, isKept } = keeping()
    await nextTick()
    snippet.value = 'draft'
    Object.assign(useDiffStore(), BLANK)
    expect(isKept()).toBe(true)
    await nextTick()
    expect(isKept()).toBe(true)
  })

  it('is not kept once something else was in front before the snippet', async () => {
    Object.assign(useDiffStore(), TEXTS)
    const { snippet, isKept } = keeping()
    await nextTick()
    useDiffStore().mode = 'paste'
    await nextTick()
    expect(isKept()).toBe(false)
    snippet.value = 'draft'
    expect(isKept()).toBe(false)
  })

  it('is never there for a merge, or a snippet tab in front from the start', () => {
    Object.assign(useDiffStore(), TEXTS)
    useMergeStore().isOpen = true
    const { snippet, isKept } = keeping()
    expect(isKept()).toBe(false)
    snippet.value = 'draft'
    expect(isKept()).toBe(false)
  })

  it('is there for text alone, not for another kind of comparison', () => {
    Object.assign(useDiffStore(), {
      left: { kind: 'spreadsheet', name: 'a.xlsx', sheets: [] },
      right: { kind: 'spreadsheet', name: 'b.xlsx', sheets: [] }
    })
    expect(keeping().isKept()).toBe(false)
  })
})
