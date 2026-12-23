import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import TabColumn from '../../../../src/App/RendererProcess/Tabs/TabColumn.vue'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

function openSnippetTab(): void {
  const tabs = useTabsStore()
  tabs.init()
  tabs.openSnippet({ id: null, initialContent: 'note' }, 'Note')
}

const pointer = (type: string, clientX: number): PointerEvent =>
  new PointerEvent(type, { clientX, bubbles: true, cancelable: true })

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', function observer(): object {
    return { observe: (): void => undefined, disconnect: (): void => undefined }
  })
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: (): void => undefined
  })
})

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

describe('TabColumn', () => {
  it('is not drawn until a tab is open', () => {
    expect(mountComponent(TabColumn, { side: 'left' }).findAll('.tab-column')).toHaveLength(0)
  })

  it('stacks the tabs at the width the settings hold', async () => {
    const column = mountComponent(TabColumn, { side: 'left' })
    openSnippetTab()
    await column.settle()
    expect(column.find('.tab-column').classList.contains('left')).toBe(true)
    expect(column.find('.tab-column').style.width).toBe('200px')
    expect(column.findAll('.diff-tabs.column .tab')).toHaveLength(1)
  })

  it.each([
    ['left', 240],
    ['right', 160]
  ] as const)(
    'on the %s, a drag of its grip to the right leaves it %i wide',
    async (side, width) => {
      const column = mountComponent(TabColumn, { side })
      openSnippetTab()
      await column.settle()
      column.find('.tab-grip').dispatchEvent(pointer('pointerdown', 500))
      window.dispatchEvent(pointer('pointermove', 540))
      window.dispatchEvent(pointer('pointerup', 540))
      await column.settle()
      expect(column.find('.tab-column').style.width).toBe(`${String(width)}px`)
      expect(useSettingsStore().tabColumnWidth).toBe(width)
    }
  )

  it('goes back to its opening width on a double-click of the grip', async () => {
    const column = mountComponent(TabColumn, { side: 'right' })
    openSnippetTab()
    useSettingsStore().setTabColumnWidth(300)
    await column.settle()
    expect(column.find('.tab-column').style.width).toBe('300px')
    column.find('.tab-grip').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await column.settle()
    expect(column.find('.tab-column').style.width).toBe('200px')
  })

  it('refuses to drag a snippet tab whose document is not mounted', async () => {
    const column = mountComponent(TabColumn, { side: 'left' })
    openSnippetTab()
    await column.settle()
    const drag = new Event('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(drag, 'dataTransfer', { value: null })
    column.find('.tab').dispatchEvent(drag)
    expect(drag.defaultPrevented).toBe(true)
  })
})
