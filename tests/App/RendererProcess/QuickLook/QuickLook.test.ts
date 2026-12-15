import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import QuickLook from '../../../../src/App/RendererProcess/QuickLook/QuickLook.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { listedSnippet } from '../Snippets/listedEntries'
import { scrollingRows, stopScrollingRows } from '../Vault/sectionHarness'

const platform = vi.hoisted(() => ({ isMac: false }))

vi.mock('../../../../src/Shared/Ui/Keyboard/isMac', () => ({
  get isMac(): boolean {
    return platform.isMac
  }
}))

type Shown = ReturnType<typeof mountComponent>
type WindowApi = Window['api']

interface LauncherMain {
  readonly api: Partial<WindowApi>
  readonly copied: string[]
  readonly asked: string[]
  readonly summon: () => void
  readonly dismiss: () => void
}

beforeEach(() => {
  scrollingRows()
})

afterEach(() => {
  stopScrollingRows()
  vi.useRealTimers()
  platform.isMac = false
})

function launcherMain(): LauncherMain {
  const copied: string[] = []
  const asked: string[] = []
  const summons: (() => void)[] = []
  const dismissals: (() => void)[] = []
  const api: Partial<WindowApi> = {
    onQuickLookShow: (listener): void => {
      summons.push(listener)
    },
    onQuickLookDismiss: (listener): void => {
      dismissals.push(listener)
    },
    openText: () => Promise.resolve({ ok: true, value: 'echo hello' }),
    sealText: () => Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } }),
    copyText: (text) => {
      copied.push(text)
      return Promise.resolve({ ok: true })
    },
    quickLookHide: () => {
      asked.push('hide')
      return Promise.resolve(null)
    },
    quickLookOpen: (row) => {
      asked.push(`open ${row.kind} ${row.id}`)
      return Promise.resolve(null)
    }
  }
  const summon = (): void => {
    for (const listener of summons) listener()
  }
  const dismiss = (): void => {
    for (const listener of dismissals) listener()
  }
  return { api, copied, asked, summon, dismiss }
}

async function mountLauncher(main: LauncherMain = launcherMain()): Promise<Shown> {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSnippetStore().entries = [
    listedSnippet('zebra', { name: 'Zebra', tags: ['ops'], iv: 'iv', data: 'box' }),
    listedSnippet('chart', { name: 'Chart', language: 'mermaid', iv: 'iv', data: 'box' })
  ]
  const mounted = mountComponent(QuickLook, {}, { api: main.api, pinia })
  await mounted.settle()
  return mounted
}

function search(mounted: Shown, text: string): HTMLInputElement {
  const input = mounted.find('.ql-input', HTMLInputElement)
  input.value = text
  input.dispatchEvent(new Event('input'))
  return input
}

function press(target: HTMLElement, key: string, chord: KeyboardEventInit = {}): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...chord }))
}

const rowNames = (mounted: Shown): string[] =>
  mounted.findAll('.ql-res .ql-name').map((name) => name.textContent.trim())

const tipOf = async (): Promise<string | null | undefined> =>
  (await mountLauncher()).root.querySelector('.ql-add')?.getAttribute('data-tip')

const footerText = (mounted: Shown): string => mounted.find('.ql-foot').textContent

describe('QuickLook', () => {
  it('puts the caret in the search box, and again each time it is summoned', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    const input = mounted.find('.ql-input')
    expect(document.activeElement).toBe(input)
    input.blur()
    main.summon()
    expect(document.activeElement).toBe(input)
  })

  it('finds snippets by what is typed', async () => {
    const mounted = await mountLauncher()
    search(mounted, 'zeb')
    await mounted.settle()
    expect(rowNames(mounted)[0]).toBe('Zebra')
  })

  it('says what Enter does on the selected row', async () => {
    const mounted = await mountLauncher()
    search(mounted, 'chart')
    await mounted.settle()
    expect(footerText(mounted)).toContain('↵ Open')
  })

  it('selects the row pressed and opens it in the main window once the card has faded', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    search(mounted, 'chart')
    await mounted.settle()
    mounted.find('.ql-res').click()
    await mounted.settle()
    expect(main.asked).toEqual([])
    await vi.runAllTimersAsync()
    expect(main.asked).toEqual(['open snippet chart'])
  })

  // Windows shows a hidden window's last frame again, so main leaves the hide to the fade.
  it('fades the card out when main dismisses it, and asks main to hide it', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    main.dismiss()
    await mounted.settle()
    expect(mounted.find('.ql').classList.contains('closing')).toBe(true)
    await vi.runAllTimersAsync()
    expect(main.asked).toEqual(['hide'])
    main.summon()
    await mounted.settle()
    expect(mounted.find('.ql').classList.contains('closing')).toBe(false)
  })

  it('copies the selected snippet, says so, then gets out of the way', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    const input = search(mounted, 'zebra')
    await mounted.settle()
    press(input, 'c', { metaKey: true })
    await mounted.settle()
    expect(main.copied).toEqual(['echo hello'])
    expect(mounted.find('.ql-toast strong').textContent).toBe('Zebra')
    await vi.runAllTimersAsync()
    expect(main.asked).toContain('hide')
  })

  it('names the new-snippet key in the platform’s own words', async () => {
    expect(await tipOf()).toContain('Ctrl+N')
    platform.isMac = true
    expect(await tipOf()).toContain('⌘N')
  })

  it('paints a row’s tags in the library’s colours', async () => {
    const mounted = await mountLauncher()
    useSnippetStore().tags = { ops: { color: '#ff8800', rank: 0 } }
    search(mounted, 'zebra')
    await mounted.settle()
    expect(mounted.find('.ql-res .tag-word').style.getPropertyValue('--tc')).toBe('#ff8800')
  })

  it('opens a tool in the launcher and comes back to the list, keeping the tool', async () => {
    const mounted = await mountLauncher()
    mounted.find('.ql-res.section').click()
    await mounted.settle()
    mounted.find('.ql-res.sub').click()
    await mounted.settle()
    expect(mounted.findAll('.ql-input')).toEqual([])
    mounted.find('.qc button').click()
    await mounted.settle()
    expect(mounted.findAll('.ql-input')).toHaveLength(1)
    expect(mounted.findAll('.qc')).toHaveLength(1)
  })

  it('starts a snippet named by what was typed, and writes it from the sheet', async () => {
    const mounted = await mountLauncher()
    search(mounted, ' Notes ')
    mounted.find('.ql-add').click()
    await mounted.settle()
    expect(mounted.find('.ql-compose-name', HTMLInputElement).value).toBe('Notes')
    expect(document.activeElement).toBe(mounted.find('.ql-compose-text'))
    await fillSheet(mounted)
    expect(mounted.find('.ql-compose-name', HTMLInputElement).value).toBe('Todo')
    expect(mounted.find('select.ql-compose-lang', HTMLSelectElement).value).toBe('markdown')
    mounted.find('.ql-compose-back').click()
    await mounted.settle()
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })
})

async function fillSheet(mounted: Shown): Promise<void> {
  const fields: readonly [string, string, string][] = [
    ['.ql-compose-text', '- milk', 'input'],
    ['.ql-compose-name', 'Todo', 'input'],
    ['select.ql-compose-lang', 'markdown', 'change']
  ]
  for (const [selector, text, kind] of fields) {
    const field = mounted.find(selector)
    Object.assign(field, { ['value']: text })
    field.dispatchEvent(new Event(kind))
    await mounted.settle()
  }
}
