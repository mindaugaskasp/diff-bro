import { afterEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import MermaidViewerDialog from '../../../../../src/Modules/Comparison/Renderer/Components/MermaidViewerDialog.vue'
import { type Mounted, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { diagramsFor } from './viewerDesk'

interface View {
  readonly name?: string | null
  readonly code: string
  readonly theme?: string | null
}

type Viewer = Omit<Mounted<object>, 'setProps'> & {
  readonly showView: (view: View) => Promise<void>
}

const isFull = ref(false)

afterEach(() => {
  isFull.value = false
})

async function openViewer(view: View): Promise<Viewer> {
  const desk = { ...diagramsFor({}), isFullScreen: (): boolean => isFull.value }
  const mounted = mountComponent(MermaidViewerDialog, { desk, view })
  const { root, pinia, emissions, find, findAll, settle, unmount } = mounted
  const showView = (next: View): Promise<void> => mounted.setProps({ view: next })
  await settle()
  return { root, pinia, emissions, find, findAll, settle, unmount, showView }
}

const pickedTheme = (viewer: Viewer): string => viewer.find('.seg-opt.on').textContent.trim()
const panelWidth = (viewer: Viewer): string => viewer.find('.panel').style.width
const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

describe('MermaidViewerDialog', () => {
  it('opens filling the window, titled with the diagram’s name and ground', async () => {
    const viewer = await openViewer({ name: 'Flow', code: 'graph TD', theme: 'dark' })
    expect(textOf(viewer.find('.title'))).toBe('Flow')
    expect(pickedTheme(viewer)).toBe('Dark')
    expect(panelWidth(viewer)).toBe(`${String(window.innerWidth * 0.92)}px`)
  })

  it('gives focus back to what opened it when it closes', async () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const viewer = await openViewer({ name: 'Flow', code: 'graph TD' })
    viewer.unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it('is a labelled modal that takes focus and keeps Tab inside it', async () => {
    const viewer = await openViewer({ name: 'Flow', code: 'graph TD' })
    const panel = viewer.find('.panel')
    expect(['role', 'aria-modal', 'aria-label'].map((name) => panel.getAttribute(name))).toEqual([
      'dialog',
      'true',
      'Flow'
    ])
    expect(document.activeElement).toBe(panel)
    const close = viewer.find('.tbtn.close')
    for (const button of panel.querySelectorAll<HTMLElement>('button')) {
      Object.defineProperty(button, 'offsetParent', { value: panel, configurable: true })
    }
    close.focus()
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    window.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(panel.contains(document.activeElement)).toBe(true)
    expect(document.activeElement).not.toBe(close)
  })

  it('names a diagram with no name, on the automatic ground', async () => {
    const viewer = await openViewer({ code: 'graph TD', name: '', theme: '' })
    expect(textOf(viewer.find('.title'))).toBe('Diagram')
    expect(pickedTheme(viewer)).toBe('Auto')
    const bare = await openViewer({ code: 'graph TD', name: null, theme: null })
    expect(textOf(bare.findAll('.title')[1] ?? bare.root)).toBe('Diagram')
  })

  it('takes the ground of the next diagram it is shown', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    await viewer.showView({ code: 'graph LR', theme: 'light' })
    expect(pickedTheme(viewer)).toBe('Light')
  })

  it('restores the panel to its own size and fills the window again', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    const fill = (): HTMLElement =>
      viewer.find('[aria-label="Restore size"], [aria-label="Maximize"]')
    expect(fill().getAttribute('aria-label')).toBe('Restore size')
    fill().click()
    await viewer.settle()
    expect(fill().getAttribute('aria-label')).toBe('Maximize')
    expect(panelWidth(viewer)).toBe(`${String(Math.min(880, window.innerWidth * 0.9))}px`)
    window.dispatchEvent(new Event('resize'))
    fill().click()
    await viewer.settle()
    window.dispatchEvent(new Event('resize'))
    await viewer.settle()
    expect(panelWidth(viewer)).toBe(`${String(window.innerWidth * 0.92)}px`)
  })

  it('stops filling when a corner is dragged', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    viewer.find('.resize-handle.se').dispatchEvent(new MouseEvent('pointerdown', { clientX: 5 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await viewer.settle()
    expect(viewer.find('[aria-label="Maximize"]').dataset['tip']).toBe('Fill the window')
  })

  it('fills the window when the app goes full screen', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    viewer.find('[aria-label="Restore size"]').click()
    await viewer.settle()
    isFull.value = true
    await viewer.settle()
    expect(viewer.root.querySelector('[aria-label="Restore size"]')).not.toBeNull()
    isFull.value = false
    await viewer.settle()
    expect(viewer.root.querySelector('[aria-label="Restore size"]')).not.toBeNull()
  })

  it('zooms, fits, and pans its stage', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    viewer.find('[aria-label="Zoom in"]').click()
    await viewer.settle()
    expect(viewer.find('.pct').textContent.trim()).toBe('120%')
    const percent = viewer.find('.pct', HTMLButtonElement)
    expect([percent.type, percent.getAttribute('aria-label')]).toEqual([
      'button',
      '120% — scale the diagram to fit the window'
    ])
    viewer.find('[aria-label="Zoom out"]').click()
    viewer.find('.pct').click()
    viewer.find('.tbtn.wide').click()
    const stage = viewer.find('.stage')
    stage.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0 }))
    stage.dispatchEvent(new MouseEvent('pointermove', { clientX: 4, clientY: 2 }))
    stage.dispatchEvent(new MouseEvent('pointerup'))
    stage.dispatchEvent(new MouseEvent('pointerleave'))
    stage.dispatchEvent(new WheelEvent('wheel', { deltaY: 50 }))
    await viewer.settle()
    expect(viewer.find('.transform').style.transform).toContain('translate(4px, 2px)')
  })

  it('drops the zoom tween only while a drag pans', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    const stage = viewer.find('.stage')
    stage.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0 }))
    await viewer.settle()
    expect(viewer.find('.transform').classList.contains('panning')).toBe(true)
    stage.dispatchEvent(new MouseEvent('pointerleave'))
    await viewer.settle()
    expect(viewer.find('.transform').classList.contains('panning')).toBe(false)
  })

  it('closes from its button, Escape and the backdrop, but not other keys', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    viewer.find('.tbtn.close').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    const backdrop = viewer.find('.viewer-backdrop')
    backdrop.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(viewer.emissions('close')).toEqual([[], [], []])
    viewer.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(viewer.emissions('close')).toHaveLength(3)
  })

  it('draws on the ground picked in its own control', async () => {
    const viewer = await openViewer({ code: 'graph TD' })
    viewer
      .findAll('.seg-opt')
      .find((option) => option.textContent.trim() === 'Light')
      ?.click()
    await viewer.settle()
    expect(pickedTheme(viewer)).toBe('Light')
  })
})
