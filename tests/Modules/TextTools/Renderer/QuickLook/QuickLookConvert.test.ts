import { describe, expect, it } from 'vitest'
import type { HashClient } from '../../../../../src/Modules/TextTools/Contract/HashClient'
import QuickLookConvert from '../../../../../src/Modules/TextTools/Renderer/QuickLook/QuickLookConvert.vue'
import { ok } from '../../../../../src/Shared/Kernel/ok'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Panel, copyText, mountPart } from '../ToolPanel/toolPanel'

const hashFile: HashClient['hashFile'] = async () => Promise.resolve(ok(null))
const hashText: HashClient['hashText'] = async () =>
  Promise.resolve(ok({ md5: '', sha1: '', sha256: '', sha512: '', crc32: '' }))

const PANELS: readonly (readonly [string, string])[] = [
  ['epoch', '.te'],
  ['uuid', '.tu'],
  ['url', '.tur'],
  ['jwt', '.tj'],
  ['json', '.tjs'],
  ['lines', '.tln'],
  ['hash', '.th'],
  ['regex', '.tre'],
  ['base64', '.tb'],
  ['xml', '.txm']
]

const openTool = (panel: string): Panel =>
  mountPart(QuickLookConvert, {
    tool: { name: `Tool ${panel}`, panel },
    copyText,
    hashText,
    hashFile
  })

const press = (target: Element, key: string): KeyboardEvent => {
  const pressed = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.dispatchEvent(pressed)
  return pressed
}

describe('QuickLookConvert', () => {
  it.each(PANELS)('opens the %s panel compact, under its name', async (panel, root) => {
    const tool = openTool(panel)
    await tool.settle()
    expect(tool.find('.qc-name').textContent).toBe(`Tool ${panel}`)
    expect(tool.find(`.qc-panel ${root}`).classList.contains('compact')).toBe(true)
  })

  it('focuses the first field of the panel once open', async () => {
    const tool = openTool('json')
    await tool.settle()
    expect(document.activeElement).toBe(tool.find('.qc-panel textarea'))
  })

  it('focuses the panel itself when a tool it does not know has no field', async () => {
    const tool = openTool('unknown')
    await tool.settle()
    expect(tool.find('svg.qc-ico', SVGElement).innerHTML).toContain('path')
    expect(document.activeElement).toBe(tool.find('.qc-panel'))
  })

  it('takes focus again each time it is shown, and not when hidden', async () => {
    const tool = mountComponent(QuickLookConvert, {
      tool: { name: 'URL', panel: 'url' },
      isVisible: true,
      copyText,
      hashText,
      hashFile
    })
    await tool.settle()
    const back = tool.find('.qc-back')
    back.focus()
    await tool.setProps({ isVisible: false })
    await tool.settle()
    expect(document.activeElement).toBe(back)
    await tool.setProps({ isVisible: true })
    await tool.settle()
    expect(document.activeElement).toBe(tool.find('.qc-panel textarea'))
  })

  it('goes back from its button and from ← with nowhere left for the caret', () => {
    const tool = openTool('json')
    tool.find('.qc-back').click()
    const stepped = press(tool.find('.qc-head'), 'ArrowLeft')
    expect(stepped.defaultPrevented).toBe(true)
    expect(tool.emissions('back')).toEqual([[], []])
  })

  it('keeps ← for a field whose caret can still move', async () => {
    const tool = openTool('url')
    await tool.settle()
    const field = tool.find('.qc-panel textarea', HTMLTextAreaElement)
    field.value = 'abc'
    field.setSelectionRange(2, 2)
    press(field, 'ArrowLeft')
    expect(tool.emissions('back')).toEqual([])
  })

  it('is dismissed by Escape', () => {
    const tool = openTool('lines')
    press(tool.find('.qc-panel'), 'Escape')
    expect(tool.emissions('dismiss')).toEqual([[]])
  })

  it('focuses nothing when closed before it could', async () => {
    const tool = openTool('json')
    tool.unmount()
    await tool.settle()
    expect(document.activeElement).toBe(document.body)
  })
})
