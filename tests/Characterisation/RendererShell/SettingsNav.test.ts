import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import { pagesOn, useSettingsNav } from './settingsSubject'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'platform')
})

describe('the Settings navigation', () => {
  it('opens on the first page of the first group by default', () => {
    expect(useSettingsNav().nav.value).toEqual({ page: 'appearance', open: 'general' })
  })

  it('opens on the page it was asked for, its group unfolded', () => {
    useUiStore().openSettings('cli')
    expect(useSettingsNav().nav.value).toEqual({ page: 'cli', open: 'integrations' })
  })

  it('follows a page asked for while the dialog stays open', async () => {
    const { nav } = useSettingsNav()
    useUiStore().openSettings('logs')
    await nextTick()
    expect(nav.value).toEqual({ page: 'logs', open: 'data' })
  })

  it('stays where it is when the asked page is cleared', async () => {
    useUiStore().openSettings('logs')
    const { nav } = useSettingsNav()
    useUiStore().settingsTab = null
    await nextTick()
    expect(nav.value).toEqual({ page: 'logs', open: 'data' })
  })

  it('shows a page picked from the list', () => {
    const { nav, showPage } = useSettingsNav()
    showPage('email')
    expect(nav.value).toEqual({ page: 'email', open: 'integrations' })
  })

  it('unfolds a group clicked, on its first page', () => {
    const { nav, toggleGroup } = useSettingsNav()
    toggleGroup('data')
    expect(nav.value).toEqual({ page: 'storage', open: 'data' })
  })

  it('offers the Windows desktop page only on Windows', async () => {
    expect(await pagesOn('Linux x86_64')).not.toContain('desktop')
    expect(await pagesOn('Win32')).toContain('desktop')
  })
})
