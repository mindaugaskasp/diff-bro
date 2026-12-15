import { type Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useSnippetTabs } from '../../../src/App/RendererProcess/Tabs/useSnippetTabs'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useStorageFolderMove } from './settingsSubject'

const calls: string[] = []
let resetFolder: Mock<() => Promise<unknown>>

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  calls.length = 0
  resetFolder = vi.fn(async () => {
    calls.push('reset')
    return Promise.resolve({ ok: true, dir: '/d' })
  })
  Reflect.set(window, 'api', {
    dataDirChoose: vi.fn(async () => {
      calls.push('choose')
      return Promise.resolve({ ok: true, dir: '/x' })
    }),
    dataDirReset: resetFolder,
    relaunch: vi.fn(async () => {
      calls.push('relaunch')
      return Promise.resolve()
    })
  })
  useTabsStore().init()
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

async function openSnippetTab(isDirty: boolean): Promise<string> {
  const { activeSnippetTab } = useSnippetTabs()
  useSnippetStore().editingSnippet = { id: null, initialContent: '' }
  await nextTick()
  const id = activeSnippetTab.value?.id ?? ''
  useTabsStore().setSnippetMeta(id, { dirty: isDirty })
  return id
}

describe('moving the data folder', () => {
  it('moves, saves the session, then restarts', async () => {
    const saveSession = vi.spyOn(useTabsStore(), 'saveSession').mockImplementation(async () => {
      calls.push('session')
      return Promise.resolve()
    })
    await useStorageFolderMove().choose()
    expect(saveSession).toHaveBeenCalledOnce()
    expect(calls).toEqual(['choose', 'session', 'relaunch'])
  })

  it('resets to the default folder the same way', async () => {
    await useStorageFolderMove().reset()
    expect(calls).toEqual(['reset', 'relaunch'])
  })

  it('restarts nothing after a cancelled pick or a refusal', async () => {
    for (const answer of [{ canceled: true }, { ok: false, error: 'not-empty' }, null, undefined]) {
      calls.length = 0
      resetFolder.mockImplementation(async () => Promise.resolve(answer))
      await useStorageFolderMove().reset()
      expect(calls, JSON.stringify(answer)).toEqual([])
    }
  })

  it('an unsaved snippet tab blocks the move before the folder is picked, and comes to the front', async () => {
    const id = await openSnippetTab(true)
    useTabsStore().newUntitledTab()
    await useStorageFolderMove().choose()
    expect(calls).toEqual([])
    expect(useTabsStore().activeId).toBe(id)
    expect(useDiffStore().notice).toBe(t('appUpdatedNotice.saveSnippetFirst'))
  })

  it('a saved snippet tab does not block it', async () => {
    await openSnippetTab(false)
    await useStorageFolderMove().choose()
    expect(calls).toEqual(['choose', 'relaunch'])
  })
})
