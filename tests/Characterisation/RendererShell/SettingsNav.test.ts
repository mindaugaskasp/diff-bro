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
  it('opens on the first page by default', () => {
    expect(useSettingsNav().page.value).toBe('appearance')
  })

  it('opens on the page it was asked for', () => {
    useUiStore().openSettings('cli')
    expect(useSettingsNav().page.value).toBe('cli')
  })

  it('follows a page asked for while the dialog stays open', async () => {
    const { page } = useSettingsNav()
    useUiStore().openSettings('logs')
    await nextTick()
    expect(page.value).toBe('logs')
  })

  it('stays where it is when the asked page is cleared', async () => {
    useUiStore().openSettings('logs')
    const { page } = useSettingsNav()
    useUiStore().settingsTab = null
    await nextTick()
    expect(page.value).toBe('logs')
  })

  it('shows a page picked from the list, and the first for one that is not here', () => {
    const { page, showPage } = useSettingsNav()
    showPage('email')
    expect(page.value).toBe('email')
    showPage('nope')
    expect(page.value).toBe('appearance')
  })

  it('offers the Windows desktop page only on Windows', async () => {
    expect(await pagesOn('Linux x86_64')).not.toContain('desktop')
    expect(await pagesOn('Win32')).toContain('desktop')
  })
})
