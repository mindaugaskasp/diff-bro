import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import TopBar from '../../../../src/App/RendererProcess/Toolbar/TopBar.vue'
import { MOD } from '../../../../src/Shared/Ui/Keyboard/mod'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

// jsdom has no ResizeObserver or scrollIntoView; the tab strip needs both.
class QuietResizeObserver {
  private watched: Element[] = []

  public observe(target: Element): void {
    this.watched.push(target)
  }

  public unobserve(target: Element): void {
    this.watched = this.watched.filter((element) => element !== target)
  }

  public disconnect(): void {
    this.watched = []
  }
}

function openSnippetTab(): void {
  const tabs = useTabsStore()
  tabs.init()
  tabs.openSnippet({ id: null, initialContent: 'note' }, 'Note')
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', QuietResizeObserver)
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: (): void => undefined
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

describe('TopBar', () => {
  it('lays the tabs and the toolbar along one band', async () => {
    const mounted = mountComponent(TopBar, {})
    openSnippetTab()
    await mounted.settle()
    const band = mounted.find('.topbar.band')
    expect(band.querySelectorAll('.tab')).toHaveLength(1)
    expect(band.querySelector('header.toolbar')).toBeInstanceOf(HTMLElement)
  })

  it('names the open tab in place of the strip while the tabs are a column', async () => {
    const mounted = mountComponent(TopBar, {})
    openSnippetTab()
    useSettingsStore().tabPlacement = 'right'
    await mounted.settle()
    const band = mounted.find('.topbar.band')
    expect(band.querySelectorAll('.tab')).toHaveLength(0)
    expect(band.querySelector('.open-tab-name')?.textContent).toBe('Note')
  })

  it('leads with the sidebar’s toggle, ruled off, which hides it and shows it again', async () => {
    const mounted = mountComponent(TopBar, {})
    const toggle = mounted.find('.topbar > button.sidebar-toggle:first-child')
    expect(toggle.nextElementSibling?.className).toBe('topbar-rule')
    expect(toggle.getAttribute('aria-label')).toBe('Hide the sidebar')
    expect(toggle.dataset['tip']).toBe(`Hide the sidebar (${MOD}+B)`)
    toggle.click()
    await mounted.settle()
    expect(useSettingsStore().sidebarCollapsed).toBe(true)
    expect(toggle.getAttribute('aria-label')).toBe('Show the sidebar')
    expect(toggle.dataset['tip']).toBe(`Show the sidebar (${MOD}+B)`)
    toggle.click()
    await mounted.settle()
    expect(useSettingsStore().sidebarCollapsed).toBe(false)
  })

  it('refuses to drag a snippet tab whose document is not mounted', async () => {
    const mounted = mountComponent(TopBar, {})
    openSnippetTab()
    await mounted.settle()
    const drag = new Event('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(drag, 'dataTransfer', { value: null })
    mounted.find('.tab').dispatchEvent(drag)
    expect(drag.defaultPrevented).toBe(true)
  })
})
