import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCommands } from '../../../src/App/RendererProcess/useCommands'
import { useTabsStore } from '../../../src/App/RendererProcess/useTabsStore'

const saved = vi.hoisted(() => ({ saveTabAsFile: vi.fn() }))
vi.mock('../../../src/App/RendererProcess/saveTabAsFile', () => saved)

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  saved.saveTabAsFile.mockClear()
})

describe('saving a snippet as a file', () => {
  it('saves nothing with no tab in front', () => {
    expect(useTabsStore().activeId).toBeNull()
    useCommands().run('save-snippet-as-file')
    expect(saved.saveTabAsFile).not.toHaveBeenCalled()
  })

  it('saves the tab in front', () => {
    const tabs = useTabsStore()
    tabs.init()
    useCommands().run('save-snippet-as-file')
    expect(saved.saveTabAsFile).toHaveBeenCalledWith(tabs.activeId)
  })
})
