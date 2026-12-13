import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { silentBridge, uiShelf, useCommands } from './commandsSubject'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  silentBridge('0.0.0-test')
})

describe('useCommands', () => {
  it('runs an action against the live stores', () => {
    useCommands().run('settings-cli')
    expect(uiShelf().showSettingsDialog).toBe(true)
    expect(uiShelf().settingsTab).toBe('cli')
  })

  it('runs a menu action the same way', () => {
    useCommands().runFromMenu('shortcuts')
    expect(uiShelf().showShortcutsDialog).toBe(true)
  })

  it('counts a tool it opened as used', () => {
    useCommands().run('tools-json')
    expect(uiShelf().textTool).toBe('json')
    expect(useSettingsStore().recentTools).toContain('json')
  })

  it('runs a launch main forwarded', () => {
    useCommands().runCli({ name: 'create-snippet' })
    expect(useSnippetStore().editingSnippet).toMatchObject({ id: null, initialContent: '' })
  })

  it('reaches the stores live when it runs, not when it was made', () => {
    const { run } = useCommands()
    setActivePinia(createPinia())
    run('settings')
    expect(uiShelf().showSettingsDialog).toBe(true)
  })
})
