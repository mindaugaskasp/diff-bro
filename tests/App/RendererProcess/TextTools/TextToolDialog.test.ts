import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import TextToolDialog from '../../../../src/App/RendererProcess/TextTools/TextToolDialog.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const PANELS: readonly (readonly [string, string, string])[] = [
  ['hash', '.th', 'Checksum'],
  ['epoch', '.te', 'Epoch'],
  ['uuid', '.tu', 'UUID'],
  ['url', '.tur', 'URL'],
  ['jwt', '.tj', 'JWT'],
  ['json', '.tjs', 'JSON'],
  ['lines', '.tln', 'Lines'],
  ['base64', '.tb', 'Base64'],
  ['xml', '.txm', 'XML'],
  ['regex', '.tre', 'Regex']
]

function mountTool(tool: string, pinia: Pinia = createPinia()): ReturnType<typeof mountComponent> {
  return mountComponent(
    TextToolDialog,
    { tool },
    { pinia, api: { copyText: () => Promise.resolve({ ok: true, value: null }) } }
  )
}

function buttonNamed(name: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
}

async function typeBase64(mounted: ReturnType<typeof mountComponent>, text: string): Promise<void> {
  const input = mounted.find('textarea.tb-in', HTMLTextAreaElement)
  input.value = text
  input.dispatchEvent(new Event('input'))
  await mounted.settle()
}

describe('TextToolDialog', () => {
  it.each(PANELS)('shows the %s panel under its own name', async (tool, panel, title) => {
    const mounted = mountTool(tool)
    await mounted.settle()
    expect(mounted.find('.dialog-header h3').textContent).toBe(title)
    expect(mounted.find('.tt-desc').textContent).not.toBe('')
    expect(mounted.find(`.tt-body > ${panel}`)).toBeInstanceOf(HTMLElement)
  })

  it('names a tool it does not know generically, with no panel and no description', async () => {
    const mounted = mountTool('no-such-tool')
    await mounted.settle()
    expect(mounted.find('.dialog-header h3').textContent).toBe('Tools')
    expect(mounted.findAll('.tt-desc')).toEqual([])
    expect(mounted.find('.tt-body').children).toHaveLength(0)
  })

  it('puts the caret in the panel’s first field', async () => {
    const mounted = mountTool('base64')
    await mounted.settle()
    expect(document.activeElement).toBe(mounted.find('textarea.tb-in'))
  })

  it('keeps the output as a new snippet and closes', async () => {
    const mounted = mountTool('base64')
    const shell = useUiStore()
    shell.textTool = 'base64'
    await typeBase64(mounted, 'hi')
    buttonNamed('Save as snippet')?.click()
    expect(shell.textTool).toBeNull()
    expect(useSnippetStore().editingSnippet).toEqual({
      id: null,
      initialContent: 'aGk=',
      initialLanguage: 'plaintext',
      initialTags: []
    })
  })

  it('keeps nothing and stays open when the output emptied before the click landed', async () => {
    const mounted = mountTool('base64')
    const shell = useUiStore()
    shell.textTool = 'base64'
    await typeBase64(mounted, 'hi')
    const keep = buttonNamed('Save as snippet')
    const input = mounted.find('textarea.tb-in', HTMLTextAreaElement)
    input.value = ''
    input.dispatchEvent(new Event('input'))
    keep?.click()
    expect(shell.textTool).toBe('base64')
    expect(useSnippetStore().editingSnippet).toBeNull()
    await mounted.settle()
    expect(buttonNamed('Save as snippet')).toBeUndefined()
  })

  it('closes from its Close button', async () => {
    const mounted = mountTool('json')
    const shell = useUiStore()
    shell.textTool = 'json'
    await mounted.settle()
    buttonNamed('Close')?.click()
    expect(shell.textTool).toBeNull()
  })

  it('draws its Close as a plain button, beside a save or alone', async () => {
    const mounted = mountTool('base64')
    await mounted.settle()
    expect(buttonNamed('Close')?.className).toBe('btn')
    await typeBase64(mounted, 'hi')
    expect(buttonNamed('Save as snippet')?.className).toBe('btn')
    expect(buttonNamed('Close')?.className).toBe('btn')
  })

  it('opens at the remembered size and remembers a new one after a drag', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settings = useSettingsStore()
    settings.setDialogSize('tool', { width: 800, height: 600 })
    const mounted = mountTool('json', pinia)
    await mounted.settle()
    expect(mounted.find('.dialog').style.width).toBe('800px')
    mounted.find('.dlg-resize.se').dispatchEvent(new PointerEvent('pointerdown'))
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 250, clientY: 200 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    expect(settings.dialogSize('tool')).toEqual({ width: 500, height: 400 })
  })
})
