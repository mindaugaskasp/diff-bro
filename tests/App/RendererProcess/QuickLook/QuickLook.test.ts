import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offeredTool } from '../../../../src/App/RendererProcess/QuickLook/launcherPorts'
import QuickLook from '../../../../src/App/RendererProcess/QuickLook/QuickLook.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { t } from '../../../../src/Shared/Ui/Locale/t'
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

interface Listening {
  readonly kind: string
  readonly listener: EventListenerOrEventListenerObject
}

const listening: Listening[] = []
const originalAdd = document.addEventListener.bind(document)

beforeEach(() => {
  scrollingRows()
  vi.spyOn(document, 'addEventListener').mockImplementation((kind, listener, options) => {
    listening.push({ kind, listener })
    originalAdd(kind, listener, options)
  })
})

afterEach(() => {
  stopScrollingRows()
  vi.useRealTimers()
  vi.restoreAllMocks()
  for (const { kind, listener } of listening.splice(0)) {
    document.removeEventListener(kind, listener)
  }
  platform.isMac = false
  localStorage.clear()
  history.replaceState(null, '', '/')
})

function launcherMain(isCopyRefused = false): LauncherMain {
  const copied: string[] = []
  const asked: string[] = []
  const summons: (() => void)[] = []
  const dismissals: (() => void)[] = []
  const api: Partial<WindowApi> = {
    onQuickLookShow: (listener) => {
      summons.push(listener)
      return (): void => undefined
    },
    onQuickLookDismiss: (listener) => {
      dismissals.push(listener)
      return (): void => undefined
    },
    openText: () => Promise.resolve({ ok: true, value: 'echo hello' }),
    sealText: () => Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } }),
    copyText: (text) => {
      copied.push(text)
      return Promise.resolve({ ok: !isCopyRefused })
    },
    quickLookHide: () => {
      asked.push('hide')
      return Promise.resolve(null)
    },
    quickLookOpen: (row) => {
      asked.push(`open ${row.kind} ${row.id}`)
      return Promise.resolve(null)
    },
    quickLookPointer: ({ isOverCard }) => {
      asked.push(`pointer ${String(isOverCard)}`)
      return Promise.resolve(null)
    },
    quickLookFit: ({ width, height }) => {
      asked.push(`fit ${String(width)}x${String(height)}`)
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

const MORE_SNIPPETS = ['one', 'two', 'three'].map((id) => listedSnippet(id, { name: id }))

async function mountLauncher(
  main: LauncherMain = launcherMain(),
  more: readonly ReturnType<typeof listedSnippet>[] = []
): Promise<Shown> {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSnippetStore().entries = [
    listedSnippet('zebra', { name: 'Zebra', tags: ['ops'], iv: 'iv', data: 'box' }),
    listedSnippet('chart', { name: 'Chart', language: 'mermaid', iv: 'iv', data: 'box' }),
    ...more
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

function press(target: HTMLElement, key: string, chord: KeyboardEventInit = {}): KeyboardEvent {
  const pressed = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...chord })
  target.dispatchEvent(pressed)
  return pressed
}

const pointerAt = (target: EventTarget, kind: 'mousemove' | 'mousedown'): void => {
  target.dispatchEvent(new MouseEvent(kind, { bubbles: true, composed: true }))
}

// A leaving sheet waits out a frame of its transition.
const afterFrames = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 50)
  })

const rowNames = (mounted: Shown): string[] =>
  mounted.findAll('.ql-res .ql-name').map((name) => name.textContent.trim())

const rowNamed = (mounted: Shown, name: string): HTMLElement => {
  const row = mounted
    .findAll('.ql-res')
    .find((candidate) => candidate.querySelector('.ql-name')?.textContent.trim() === name)
  if (!row) throw new Error(`no row is named ${name}`)
  return row
}

const tipOf = async (): Promise<string | null | undefined> =>
  (await mountLauncher()).root.querySelector('.ql-add')?.getAttribute('data-tip')

const crumbText = (mounted: Shown): string => mounted.find('.ql-foot-crumb').textContent.trim()

const hintTexts = (mounted: Shown): string[] =>
  mounted.findAll('.ql-foot-hint').map((hint) => hint.textContent.replaceAll(/\s+/g, ' ').trim())

const cardOf = (mounted: Shown): HTMLElement => mounted.find('.ql')

async function openTool(mounted: Shown, name: string): Promise<void> {
  search(mounted, name)
  await mounted.settle()
  rowNamed(mounted, name).click()
  await mounted.settle()
}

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

  it('names the selected row from the search box, and none while it is compact', async () => {
    const mounted = await mountLauncher()
    const input = mounted.find('.ql-input')
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    search(mounted, 'zeb')
    await mounted.settle()
    expect(input.getAttribute('aria-activedescendant')).toBe(mounted.find('.ql-res.sel').id)
  })

  it('names the selected row in the footer, with only the keys that work on it', async () => {
    const mounted = await mountLauncher()
    search(mounted, 'chart')
    await mounted.settle()
    expect(crumbText(mounted)).toBe('Snippet · Mermaid diagram')
    expect(hintTexts(mounted)).toEqual(['↵ Open in Diff Bro', 'Ctrl+C Copy'])
  })

  it('selects the row pressed and opens it in the main window once the card has faded', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    search(mounted, 'chart')
    await mounted.settle()
    mounted.find('.ql-res').click()
    await mounted.settle()
    expect(main.asked.filter((asked) => asked.startsWith('open'))).toEqual([])
    await vi.runAllTimersAsync()
    expect(main.asked.filter((asked) => asked.startsWith('open'))).toEqual(['open snippet chart'])
  })

  // Windows shows a hidden window's last frame again, so main leaves the hide to the fade.
  it('fades the card out when main dismisses it, and asks main to hide it', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    main.dismiss()
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('closing')).toBe(true)
    await vi.runAllTimersAsync()
    expect(main.asked).toContain('hide')
    main.summon()
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('closing')).toBe(false)
  })

  it('eases the card in on each summons', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    expect(cardOf(mounted).classList.contains('entering')).toBe(false)
    main.summon()
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('entering')).toBe(true)
    await vi.runAllTimersAsync()
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('entering')).toBe(false)
  })

  it('copies the selected snippet, marks it, names it, then gets out of the way', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    const input = search(mounted, 'zebra')
    await mounted.settle()
    press(input, 'c', { metaKey: true })
    await mounted.settle()
    expect(main.copied).toEqual(['echo hello'])
    expect(mounted.find('.ql-res').classList.contains('copied')).toBe(true)
    expect(crumbText(mounted)).toBe('Copied Zebra')
    expect(main.asked).not.toContain('hide')
    await vi.runAllTimersAsync()
    expect(main.asked).toContain('hide')
  })

  it('says so when a copy is refused, and stays', async () => {
    vi.useFakeTimers()
    const main = launcherMain(true)
    const mounted = await mountLauncher(main)
    const input = search(mounted, 'zebra')
    await mounted.settle()
    press(input, 'c', { ctrlKey: true })
    await mounted.settle()
    expect(crumbText(mounted)).toBe("Couldn't copy")
    expect(mounted.findAll('.ql-res.copied')).toEqual([])
    await vi.runAllTimersAsync()
    expect(main.asked).not.toContain('hide')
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

  it('starts compact, as the search field alone with no rows and no footer', async () => {
    const mounted = await mountLauncher()
    expect(cardOf(mounted).dataset['size']).toBe('bare')
    expect(cardOf(mounted).style.width).toBe('984px')
    expect(mounted.findAll('.ql-results')).toEqual([])
    expect(mounted.findAll('.ql-foot')).toEqual([])
    expect(mounted.find('.ql-search').classList.contains('bare')).toBe(true)
  })

  it('brings the shelf out from its chevron and puts it away again', async () => {
    const mounted = await mountLauncher()
    mounted.find('.ql-shelf').click()
    await mounted.settle()
    expect(cardOf(mounted).dataset['size']).toBe('full')
    expect(cardOf(mounted).style.width).toBe(`${String(window.innerWidth - 40)}px`)
    expect(mounted.findAll('.ql-results')).toHaveLength(1)
    expect(mounted.find('.ql-shelf').getAttribute('aria-expanded')).toBe('true')
    mounted.find('.ql-shelf').click()
    await mounted.settle()
    expect(cardOf(mounted).dataset['size']).toBe('bare')
  })

  it('opens the folds of the shelf from their headers', async () => {
    const mounted = await mountLauncher(launcherMain(), MORE_SNIPPETS)
    mounted.find('.ql-shelf').click()
    await mounted.settle()
    const names = rowNames(mounted)
    rowNamed(mounted, 'Library').click()
    await mounted.settle()
    expect(rowNames(mounted).length).toBeGreaterThan(names.length)
    expect(crumbText(mounted)).toBe('Library')
    expect(hintTexts(mounted)).toEqual(['↵ Hide'])
    rowNamed(mounted, 'Tools').click()
    await mounted.settle()
    expect(rowNames(mounted)).toContain('UUID')
    expect(crumbText(mounted)).toBe('Tools')
  })

  it('opens at the full card when Settings turned compact off', async () => {
    localStorage.setItem('diffbro.settings', JSON.stringify({ quickLookCompact: false }))
    const mounted = await mountLauncher()
    expect(cardOf(mounted).dataset['size']).toBe('full')
    expect(mounted.findAll('.ql-shelf')).toEqual([])
    expect(mounted.findAll('.ql-results')).toHaveLength(1)
  })

  it('opens a tool in the launcher and comes back to the list, keeping the tool', async () => {
    const mounted = await mountLauncher()
    await openTool(mounted, 'UUID')
    expect(mounted.findAll('.ql-input')).toEqual([])
    expect(cardOf(mounted).dataset['size']).toBe('full')
    mounted.find('.qc button').click()
    await mounted.settle()
    expect(mounted.findAll('.ql-input')).toHaveLength(1)
    expect(mounted.findAll('.qc')).toHaveLength(1)
  })

  it('names an open tool’s group in its footer, with the two keys of a tool', async () => {
    const mounted = await mountLauncher()
    await openTool(mounted, 'UUID')
    expect(crumbText(mounted)).toBe(t(offeredTool('uuid')?.groupKey ?? 'missing'))
    expect(hintTexts(mounted)).toEqual(['Ctrl+↵ Copy and close', 'Ctrl+S Save as snippet'])
  })

  it('copies what a tool made and leaves on Cmd or Ctrl and Enter', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    await openTool(mounted, 'UUID')
    vi.useFakeTimers()
    press(mounted.find('.qc-panel'), 'Enter', { ctrlKey: true })
    await mounted.settle()
    expect(main.copied).toHaveLength(1)
    expect(main.copied[0]).toMatch(/^[\da-f-]{36}$/u)
    expect(crumbText(mounted)).toBe('Copied UUID')
    await vi.runAllTimersAsync()
    expect(main.asked).toContain('hide')
  })

  it('keeps what a tool made as a new snippet on Cmd or Ctrl and S', async () => {
    const mounted = await mountLauncher()
    await openTool(mounted, 'UUID')
    press(mounted.find('.qc-panel'), 's', { ctrlKey: true })
    await mounted.settle()
    expect(mounted.find('.ql-compose-text', HTMLTextAreaElement).value).toMatch(/^[\da-f-]{36}$/u)
    expect(mounted.findAll('.ql-compose-foot .ql-foot-hint')).toHaveLength(2)
  })

  it('takes and keeps nothing from a tool that has made nothing', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    await openTool(mounted, 'Base64')
    const panel = mounted.find('.qc-panel')
    press(panel, 'Enter', { ctrlKey: true })
    press(panel, 's', { ctrlKey: true })
    await mounted.settle()
    expect(main.copied).toEqual([])
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })

  it('starts a snippet named by what was typed, and writes it from the sheet', async () => {
    const mounted = await mountLauncher()
    search(mounted, ' Notes ')
    mounted.find('.ql-add').click()
    await mounted.settle()
    expect(mounted.find('.ql-compose-name', HTMLInputElement).value).toBe('Notes')
    expect(document.activeElement).toBe(mounted.find('.ql-compose-text'))
    expect(mounted.findAll('.ql-compose-draft')).toEqual([])
    await fillSheet(mounted)
    expect(mounted.find('.ql-compose-name', HTMLInputElement).value).toBe('Todo')
    expect(mounted.find('select.ql-compose-lang', HTMLSelectElement).value).toBe('markdown')
    mounted.find('.ql-compose-back').click()
    await mounted.settle()
    mounted.find('.ql-compose-discard').click()
    await mounted.settle()
    await afterFrames()
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })

  it('comes back to a draft left mid-sentence at full size, marked as a draft', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    mounted.find('.ql-add').click()
    await mounted.settle()
    await fillSheet(mounted)
    main.dismiss()
    await vi.runAllTimersAsync()
    main.summon()
    await mounted.settle()
    expect(cardOf(mounted).dataset['size']).toBe('full')
    expect(mounted.find('.ql-compose-draft').textContent).toBe('Draft')
  })
})

describe('a library that cannot be read', () => {
  it('offers no way to write a snippet over it: no + button, and Cmd+N does nothing', async () => {
    localStorage.setItem('diffbro.snippets', '{ not json')
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    useSnippetStore().entries = []
    main.summon()
    await mounted.settle()
    expect(mounted.findAll('.ql-add')).toEqual([])
    press(search(mounted, ''), 'n', { metaKey: true })
    await mounted.settle()
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })
})

describe('backing out of a draft', () => {
  it('asks before dropping unsaved work, keeps it on Save, and drops it only on Discard', async () => {
    const mounted = await mountLauncher(launcherMain())
    mounted.find('.ql-add').click()
    await mounted.settle()
    await fillSheet(mounted)

    mounted.find('.ql-compose-back').click()
    await mounted.settle()
    expect(mounted.findAll('.ql-compose')).toHaveLength(1)
    expect(mounted.find('.ql-compose-ask').textContent.trim()).toBe('Discard draft?')

    const body = mounted.find('.ql-compose-text')
    Object.assign(body, { ['value']: '- milk and eggs' })
    body.dispatchEvent(new Event('input'))
    await mounted.settle()
    expect(mounted.findAll('.ql-compose-ask')).toEqual([])

    mounted.find('.ql-compose-back').click()
    await mounted.settle()
    mounted.find('.ql-compose-discard').click()
    await mounted.settle()
    await afterFrames()
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })

  it('leaves at once when there is nothing to lose', async () => {
    const mounted = await mountLauncher(launcherMain())
    mounted.find('.ql-add').click()
    await mounted.settle()
    mounted.find('.ql-compose-back').click()
    await mounted.settle()
    await afterFrames()
    expect(mounted.findAll('.ql-compose')).toEqual([])
  })
})

describe('QuickLook over a window larger than its card', () => {
  it('tells main when the pointer comes onto the card and leaves it, once each', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    pointerAt(cardOf(mounted), 'mousemove')
    pointerAt(cardOf(mounted), 'mousemove')
    pointerAt(document.body, 'mousemove')
    expect(main.asked.filter((asked) => asked.startsWith('pointer'))).toEqual([
      'pointer true',
      'pointer false'
    ])
  })

  it('puts the card away on a press beside it, and not on one inside it', async () => {
    vi.useFakeTimers()
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    pointerAt(cardOf(mounted), 'mousedown')
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('closing')).toBe(false)
    pointerAt(document.body, 'mousedown')
    await mounted.settle()
    expect(cardOf(mounted).classList.contains('closing')).toBe(true)
    await vi.runAllTimersAsync()
    expect(main.asked).toContain('hide')
  })

  it('leaves the window its size, since only a resized window acts on one', async () => {
    const main = launcherMain()
    await mountLauncher(main)
    expect(main.asked.filter((asked) => asked.startsWith('fit'))).toEqual([])
  })
})

describe('QuickLook in a window resized to its card', () => {
  beforeEach(() => {
    history.replaceState(null, '', '#native')
    vi.spyOn(window.screen, 'availWidth', 'get').mockReturnValue(1440)
    vi.spyOn(window.screen, 'availHeight', 'get').mockReturnValue(900)
  })

  it('asks main to fit the window to the card, and sizes the card by the window alone', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    mounted.find('.ql-shelf').click()
    await mounted.settle()
    expect(main.asked.filter((asked) => asked.startsWith('fit'))).toEqual([
      'fit 760x70',
      'fit 760x480'
    ])
    expect(cardOf(mounted).getAttribute('style')).toBeNull()
  })

  it('leaves the pointer alone, for the window is the card', async () => {
    const main = launcherMain()
    const mounted = await mountLauncher(main)
    pointerAt(document.body, 'mousemove')
    pointerAt(document.body, 'mousedown')
    await mounted.settle()
    expect(main.asked.filter((asked) => asked.startsWith('pointer'))).toEqual([])
    expect(cardOf(mounted).classList.contains('closing')).toBe(false)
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
