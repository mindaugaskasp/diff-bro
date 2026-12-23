import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import EditorTextSetting from '../../../../../src/Modules/Settings/Renderer/Components/EditorTextSetting.vue'
import {
  type EditorFontStore,
  createEditorFontStore
} from '../../../../../src/Modules/Settings/Renderer/createEditorFontStore'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const INSTALLED = new Set(['Menlo', 'Fira Code'])

function fontStore(family = ''): EditorFontStore {
  setActivePinia(createPinia())
  return createEditorFontStore({
    restore: () => ({ family }),
    persist: (): void => undefined
  })()
}

const GET_CONTEXT = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

// A canvas that measures an installed face at a width of its own, and a missing one as its fallback.
function canvasMeasuring(isCanvas: boolean): void {
  const drawn = { font: '' }
  const pen = {
    set font(css: string) {
      drawn.font = css
    },
    measureText: (): { width: number } => {
      const family = /"([^"]+)"/.exec(drawn.font)?.[1] ?? ''
      const fallback = drawn.font.split(' ').at(-1) ?? ''
      return { width: INSTALLED.has(family) ? 1000 : fallback.length }
    }
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => (isCanvas ? pen : null)
  })
}

const props = (
  fonts: EditorFontStore
): { fonts: EditorFontStore; zoom: number; zoomLabel: string; mod: string } => ({
  fonts,
  zoom: 1.2,
  zoomLabel: '120%',
  mod: 'Ctrl'
})

afterEach(() => {
  if (GET_CONTEXT) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', GET_CONTEXT)
})

describe('EditorTextSetting', () => {
  it('lists only the faces this computer has, after the system default', async () => {
    canvasMeasuring(true)
    const setting = mountComponent(EditorTextSetting, props(fontStore()))
    await setting.settle()
    const faces = [...setting.find('select', HTMLSelectElement).options].map((face) => face.value)
    expect(faces).toEqual(['', 'Menlo', 'Fira Code'])
  })

  it('lists no face where no canvas can measure one', async () => {
    canvasMeasuring(false)
    const setting = mountComponent(EditorTextSetting, props(fontStore()))
    await setting.settle()
    expect(setting.find('select', HTMLSelectElement).options).toHaveLength(1)
  })

  it('shows the sample in the face picked, and in the app’s own while none is', async () => {
    canvasMeasuring(true)
    const fonts = fontStore()
    const setting = mountComponent(EditorTextSetting, props(fonts))
    await setting.settle()
    const sample = setting.find('.font-preview')
    expect(sample.style.fontFamily).toBe('var(--font-mono)')
    expect(sample.style.getPropertyValue('--diff-zoom')).toBe('1.2')
    const picker = setting.find('select', HTMLSelectElement)
    picker.value = 'Menlo'
    picker.dispatchEvent(new Event('change'))
    await setting.settle()
    expect(fonts.family).toBe('Menlo')
    expect(sample.style.fontFamily).toBe('"Menlo", monospace')
  })

  it('asks to zoom out, in, and back to the start', () => {
    canvasMeasuring(false)
    const setting = mountComponent(EditorTextSetting, props(fontStore()))
    expect(setting.find('.zoom-level').textContent).toBe('120%')
    setting.find('button[aria-label="Zoom out"]').click()
    setting.find('button[aria-label="Zoom in"]').click()
    setting.findAll('button').at(-1)?.click()
    expect(setting.emissions('zoom')).toEqual([[-1], [1], [0]])
    expect(setting.find('.zoom-row + .setting-note').textContent).toBe(
      'Also Ctrl+, Ctrl− and Ctrl0.'
    )
    expect(setting.find('label.row + .setting-note').textContent).toBe(
      'Only fonts installed on this computer are listed.'
    )
  })
})
