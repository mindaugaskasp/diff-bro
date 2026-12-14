import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import {
  useDiagramWarmup,
  useSidebarTags,
  useSnippetDiffSync,
  useSnippetFilters,
  useSnippetRowActions
} from '../../../../src/App/RendererProcess/Snippets/snippetComposables'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import { recordingApi } from '../recordingApi'

const warmed = vi.hoisted((): { count: number } => ({ count: 0 }))

vi.mock('../../../../src/App/RendererProcess/Comparison/warmMermaid', () => ({
  warmMermaid: async (): Promise<void> => {
    warmed.count += 1
    return Promise.resolve()
  }
}))

const SEAL_REPLY = async (): Promise<object> =>
  Promise.resolve({ ok: true, value: { iv: crypto.randomUUID(), data: 'sealed' } })
const OPEN_REPLY = async (): Promise<object> => Promise.resolve({ ok: true, value: 'graph TD' })

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  warmed.count = 0
})
afterEach(() => {
  Reflect.deleteProperty(window, 'requestIdleCallback')
})

async function savedSnippet(language: string): Promise<string> {
  recordingApi({ sealText: SEAL_REPLY, openText: OPEN_REPLY })
  const id = await useSnippetStore().create({ name: 'flow', content: 'graph TD', language })
  return id ?? ''
}

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve()
}

describe('the library composables over the app stores', () => {
  it('filters the snippets sidebar by text', async () => {
    await savedSnippet('mermaid')
    const filters = useSnippetFilters()
    filters.query.value = 'nothing like it'
    expect(filters.hasVisible.value).toBe(false)
  })

  it('sets the one sidebar tag filter', () => {
    useSidebarTags().pick('work')
    expect(useUiStore().sidebarTags).toEqual(['work'])
  })

  it('opens a row diagram where the window shows diagrams', async () => {
    await savedSnippet('mermaid')
    const [entry] = useSnippetStore().entries
    if (!entry) throw new Error('the snippet was not kept')
    await useSnippetRowActions(() => entry).viewDiagram()
    expect(useUiStore().mermaidView?.code).toBe('graph TD')
  })

  it('takes a side in again when its snippet is on screen', async () => {
    const id = await savedSnippet('plaintext')
    mountedIn(() => {
      useSnippetDiffSync()
      return 'following'
    })
    useDiffStore().receive('left', { path: null, name: 'old', content: 'stale', snippetId: id })
    await settle()
    expect(useDiffStore().left?.content).toBe('graph TD')
  })

  it('warms the diagram renderer once the library holds a diagram', async () => {
    Reflect.set(window, 'requestIdleCallback', (run: () => void): void => {
      run()
    })
    await savedSnippet('mermaid')
    mountedIn(() => {
      useDiagramWarmup()
      return 'warming'
    })
    expect(warmed.count).toBe(1)
  })
})
