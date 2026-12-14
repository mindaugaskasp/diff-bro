import { afterEach, describe, expect, it, vi } from 'vitest'
import { type VNode, defineComponent, h, reactive } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import ToolbarOverflow from '../../../../src/App/RendererProcess/Toolbar/ToolbarOverflow.vue'
import type { ToolbarState } from '../../../../src/Modules/Comparison/Domain/Toolbar/toolbarActions'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const ICON_WIDTH = 26
const RESTING: ToolbarState = {
  isStreamed: false,
  hasUnsavedWork: true,
  canSave: true,
  isReady: true,
  comparableKind: 'text',
  isSavedDiff: false,
  isPaste: false,
  canExportImage: true,
  isSpreadsheet: false
}

const actionsShown = (): (string | undefined)[] =>
  [...document.body.querySelectorAll<HTMLElement>('.actions > button[data-action]')].map(
    (button) => button.dataset['action']
  )
const foldedLabels = (): string[] =>
  [...document.body.querySelectorAll('.popover-row')].map((row) => row.textContent.trim())

function moreButton(mounted: Mounted): HTMLElement {
  return mounted.find('.anchor > button')
}

const observers: RecordingResizeObserver[] = []

// jsdom has no ResizeObserver: this one resizes when the test says so.
class RecordingResizeObserver {
  private watched: Element[] = []

  public constructor(private readonly onResize: () => void) {
    observers.push(this)
  }

  public observe(target: Element): void {
    this.watched.push(target)
  }

  public disconnect(): void {
    this.watched = []
  }

  public resize(): void {
    if (this.watched.length > 0) this.onResize()
  }
}

// The bar folds inside a toolbar row of the given width.
async function mountInRow(width: number, state: ToolbarState): Promise<Mounted> {
  const live = reactive({ state })
  const inRow = defineComponent({
    setup: () => (): VNode => h('div', { class: 'options' }, [h(ToolbarOverflow, live)])
  })
  const mounted = mountComponent(inRow, {})
  const row = mounted.find('.options')
  Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => width })
  mounted.find('.actions').style.setProperty('--control-h-sm', `${String(ICON_WIDTH)}px`)
  await mounted.settle()
  return mounted
}

afterEach(() => {
  vi.unstubAllGlobals()
  observers.length = 0
})

describe('ToolbarOverflow', () => {
  it('draws every action inline outside a toolbar row, the save labelled and primary', async () => {
    const mounted = mountComponent(ToolbarOverflow, { state: RESTING })
    await mounted.settle()
    expect(actionsShown()).toEqual([
      'toggle-paste',
      'save',
      'share-current',
      'copy-diff',
      'export-image'
    ])
    const save = mounted.find('[data-action="save"]')
    expect(save.className).toContain('btn-primary')
    expect(save.textContent.trim()).toBe('Save')
    expect(save.dataset['tour']).toBe('save')
    expect(mounted.find('[data-action="share-current"]').dataset['tour']).toBe('share')
    expect(mounted.find('[data-action="copy-diff"]').hasAttribute('data-tour')).toBe(false)
    expect(mounted.findAll('.anchor')).toEqual([])
  })

  it('marks paste mode active and runs an inline action', async () => {
    const mounted = mountComponent(ToolbarOverflow, { state: { ...RESTING, isPaste: true } })
    await mounted.settle()
    const paste = mounted.find('[data-action="toggle-paste"]')
    expect(paste.className).toContain('active')
    paste.click()
    expect(useDiffStore().mode).toBe('paste')
  })

  it('folds what does not fit into the More menu, in fold order', async () => {
    const mounted = await mountInRow(100, RESTING)
    expect(actionsShown()).toEqual(['save', 'share-current'])
    moreButton(mounted).click()
    await mounted.settle()
    expect(moreButton(mounted).getAttribute('aria-expanded')).toBe('true')
    expect(foldedLabels()).toEqual(['Paste mode', 'Copy diff', 'Capture'])
  })

  it('runs a folded action and closes the menu', async () => {
    const mounted = await mountInRow(100, RESTING)
    moreButton(mounted).click()
    await mounted.settle()
    const paste = [...document.body.querySelectorAll<HTMLElement>('.popover-row')][0]
    paste?.click()
    await mounted.settle()
    expect(useDiffStore().mode).toBe('paste')
    expect(foldedLabels()).toEqual([])
  })

  it('closes the menu on Escape and on a click outside it', async () => {
    const mounted = await mountInRow(100, RESTING)
    moreButton(mounted).click()
    await mounted.settle()
    mounted.find('.anchor').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await mounted.settle()
    expect(foldedLabels()).toEqual([])
    moreButton(mounted).click()
    await mounted.settle()
    const backdrop = mounted.find('.popover-backdrop')
    backdrop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    backdrop.click()
    await mounted.settle()
    expect(mounted.findAll('.popover-backdrop')).toEqual([])
  })

  it('measures again when the language changes, and drops the open menu once all fits', async () => {
    const mounted = await mountInRow(100, RESTING)
    moreButton(mounted).click()
    await mounted.settle()
    Object.defineProperty(mounted.find('.options'), 'clientWidth', { get: () => 1000 })
    useSettingsStore().locale = 'en-XA'
    await mounted.settle()
    expect(actionsShown()).toHaveLength(5)
    expect(mounted.findAll('.popover-backdrop')).toEqual([])
  })

  it('keeps the menu open when the row widens but something is still folded', async () => {
    vi.stubGlobal('ResizeObserver', RecordingResizeObserver)
    const mounted = await mountInRow(100, RESTING)
    moreButton(mounted).click()
    await mounted.settle()
    Object.defineProperty(mounted.find('.options'), 'clientWidth', { get: () => 120 })
    for (const observer of observers) observer.resize()
    await mounted.settle()
    expect(actionsShown()).toEqual(['toggle-paste', 'save', 'share-current'])
    expect(foldedLabels()).toEqual(['Copy diff', 'Capture'])
  })
})
