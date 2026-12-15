import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useDiagramWarmup } from '../../../../../src/Modules/Snippets/Renderer/Editor/useDiagramWarmup'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('warming the diagram renderer where the window reports idle time', () => {
  it('waits for idle, at most four seconds', () => {
    const idle = vi.fn<(run: () => void, options: { timeout: number }) => number>(() => 1)
    vi.stubGlobal('requestIdleCallback', idle)
    const warm = vi.fn<() => void>()
    const { store } = openLibraryWorld({
      entries: [keptSnippet({ id: 'flow', name: 'Flow', language: 'mermaid' })]
    })
    effectScope().run(() => {
      useDiagramWarmup(store, warm)
    })
    expect(idle).toHaveBeenCalledWith(warm, { timeout: 4000 })
  })
})
