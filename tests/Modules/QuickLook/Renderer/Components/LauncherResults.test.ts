import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import type { QuickLookRow } from '../../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import LauncherResults from '../../../../../src/Modules/QuickLook/Renderer/Components/LauncherResults.vue'
import type { RowPaint } from '../../../../../src/Modules/QuickLook/Renderer/RowPaint'
import AppIcon from '../../../../../src/Shared/Ui/Icons/AppIcon.vue'
import { type Mounted, mountComponent } from '../../../../Shared/Ui/mountComponent'

type Rows = Omit<Mounted<object>, 'setProps' | 'pinia'> & {
  readonly select: (row: number) => Promise<void>
}

interface Shown {
  readonly results: readonly QuickLookRow[]
  readonly selected?: number
  readonly isToolsOpen?: boolean
  readonly isLibraryOpen?: boolean
  readonly isCopied?: boolean
}

const PAINT: RowPaint = {
  tagColor: (tag) => (tag === 'work' ? '#ff0000' : null),
  iconOf: (lang) => (lang === 'json' ? 'braces' : 'file'),
  rowColorHex: (color) => (color === 'red' ? '#e5484d' : null),
  rowColorId: (color) => color ?? null
}

const SNIPPET: QuickLookRow = {
  kind: 'snippet',
  id: 's1',
  name: 'Payload',
  lang: 'json',
  tags: ['json', 'work', 'api', 'later'],
  color: 'red'
}
const PLAIN: QuickLookRow = { kind: 'snippet', id: 's2', name: 'Note' }
const COMMAND: QuickLookRow = {
  kind: 'command',
  id: 'jwt',
  nameKey: 'quickLookFooter.copy',
  icon: 'key',
  action: 'Tool'
}
const RECENT: QuickLookRow = { ...COMMAND, isRecent: true }
const TOOLS: QuickLookRow = {
  kind: 'tools',
  id: 'tools',
  nameKey: 'quickLook.toolsHeader',
  count: 3
}
const LABEL: QuickLookRow = { kind: 'label', id: 'pinned', nameKey: 'quickLook.pinned' }
const LIBRARY: QuickLookRow = {
  kind: 'library',
  id: 'library',
  nameKey: 'quickLook.library',
  count: 1
}
const NOTICE: QuickLookRow = { kind: 'notice', id: 'no-match', nameKey: 'quickLook.noMatch' }
const CREATE: QuickLookRow = { kind: 'create', id: 'new', name: 'todo' }
const SECRET: QuickLookRow = { kind: 'snippet', id: 's3', name: 'Token', isSecret: true }
const MERMAID: QuickLookRow = { kind: 'snippet', id: 's4', name: 'Flow', lang: 'mermaid' }
const FOLDED: QuickLookRow = { ...PLAIN, id: 's5', isFolded: true }

function mountRows(shown: Shown): Rows {
  const mounted = mountComponent(LauncherResults, {
    results: shown.results,
    isCopied: shown.isCopied ?? false,
    copiedIndex: 0,
    isToolsOpen: shown.isToolsOpen ?? false,
    isLibraryOpen: shown.isLibraryOpen ?? false,
    newKey: '⌘N',
    paint: PAINT,
    selected: shown.selected ?? 0
  })
  const { root, emissions, find, findAll, settle, unmount } = mounted
  const select = (row: number): Promise<void> => mounted.setProps({ selected: row })
  return { root, emissions, find, findAll, settle, unmount, select }
}

function iconHtml(name: string): string {
  const host = document.createElement('div')
  const app = createApp({ render: () => h(AppIcon, { name }) })
  app.mount(host)
  const drawn = host.querySelector('svg')?.innerHTML ?? ''
  app.unmount()
  return drawn
}

const textOf = (element: Element | null | undefined): string =>
  element?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''

const scrolled: Element[] = []

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value(this: Element): void {
      scrolled.push(this)
    }
  })
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  scrolled.length = 0
})

describe('LauncherResults', () => {
  it('is a listbox whose rows are options, a label and a notice left out', async () => {
    const rows = mountRows({ results: [LABEL, SNIPPET, NOTICE, PLAIN], selected: 1 })
    const listbox = rows.find('.ql-results')
    expect([listbox.id, listbox.getAttribute('role')]).toEqual(['ql-results', 'listbox'])
    expect(rows.findAll('.ql-label, .ql-notice').map((row) => row.getAttribute('role'))).toEqual([
      'presentation',
      'presentation'
    ])
    const options = rows.findAll('[role="option"]')
    expect(options.map((row) => row.id)).toEqual(['ql-results-option-1', 'ql-results-option-3'])
    expect(options.map((row) => row.getAttribute('aria-selected'))).toEqual(['true', 'false'])
    await rows.select(3)
    expect(options.map((row) => row.getAttribute('aria-selected'))).toEqual(['false', 'true'])
  })

  it('says nothing matches when there are no rows', () => {
    expect(textOf(mountRows({ results: [] }).find('.ql-empty'))).toBe('No snippet or tool matches.')
  })

  it('draws a snippet with its kind icon, its colour, its first tag as a word and +N', () => {
    const row = mountRows({ results: [SNIPPET] }).find('li.ql-res')
    expect(row.dataset['color']).toBe('red')
    expect(row.style.getPropertyValue('--snip-color')).toBe('#e5484d')
    expect(row.querySelector('.ql-mark')?.className).toContain('glyph-well row-well')
    expect(row.querySelector('.ql-mark')?.getAttribute('data-hue')).toBe('snippet')
    expect(textOf(row.querySelector('.ql-name'))).toBe('Payload')
    expect(row.querySelector('.ql-tags')?.getAttribute('data-tip')).toBe('work, api, later')
    const words = [...row.querySelectorAll<HTMLElement>('.ql-tags .tag-word')]
    expect(words.map((word) => word.style.getPropertyValue('--tc'))).toEqual(['#ff0000'])
    expect(textOf(row.querySelector('.ql-tags .tw-label'))).toBe('work')
    expect(textOf(row.querySelector('.ql-tags .tw-more'))).toBe('+2')
  })

  it('draws a single tag with no count after it', () => {
    const row = mountRows({ results: [{ ...SNIPPET, tags: ['work'] }] }).find('li.ql-res')
    expect(textOf(row.querySelector('.ql-tags .tw-label'))).toBe('work')
    expect(row.querySelector('.ql-tags .tw-more')).toBeNull()
  })

  it('leaves a plain snippet uncoloured and with no tags', () => {
    const row = mountRows({ results: [PLAIN] }).find('li.ql-res')
    expect(row.hasAttribute('data-color')).toBe(false)
    expect(row.getAttribute('style')).toBeNull()
    expect(row.querySelector('.ql-tags')).toBeNull()
  })

  it('names a tool from the catalogue, with its action, indented unless recent', () => {
    const rows = mountRows({ results: [COMMAND, RECENT], selected: 5 }).findAll('li.ql-res')
    expect(rows.map((row) => textOf(row.querySelector('.ql-name')))).toEqual(['Copy', 'Copy'])
    expect(rows.map((row) => textOf(row.querySelector('.ql-kind')))).toEqual(['Tool', 'Tool'])
    expect(rows.map((row) => row.classList.contains('sub'))).toEqual([true, false])
  })

  it('draws a group label, and the tools header with its count and fold chevron', () => {
    const rows = mountRows({ results: [LABEL, TOOLS], isToolsOpen: true, selected: 5 })
    expect(textOf(rows.find('li.ql-label'))).toBe('Pinned')
    const header = rows.find('li.ql-res.section')
    expect(textOf(header.querySelector('.ql-kind'))).toBe('3 tools')
    expect(header.querySelector('.ql-mark')?.classList.contains('bare')).toBe(true)
  })

  it('draws a label with no key blank, and a header with no count as none', () => {
    const rows = mountRows({
      results: [
        { kind: 'label', id: 'bare' },
        { kind: 'tools', id: 'none' }
      ]
    })
    expect(textOf(rows.find('li.ql-label'))).toBe('')
    expect(textOf(rows.find('li.ql-res.section .ql-kind'))).toBe('0 tools')
  })

  it('offers to create a snippet by the typed name, with its key', () => {
    const row = mountRows({ results: [CREATE] }).find('li.ql-res.ql-res-create')
    expect(textOf(row.querySelector('.ql-name'))).toBe('Create snippet “todo”')
    expect(textOf(row.querySelector('kbd.ql-kbd'))).toBe('⌘N')
  })

  it('offers a new snippet by that name when nothing is typed', () => {
    const row = mountRows({ results: [{ ...CREATE, name: '' }] }).find('li.ql-res-create')
    expect(textOf(row.querySelector('.ql-name'))).toBe('New snippet')
  })

  it('marks the selected row, with no per-row Enter hint', async () => {
    const rows = mountRows({ results: [SNIPPET, TOOLS] })
    const selection = (): boolean[] =>
      rows.findAll('li.ql-res').map((row) => row.classList.contains('sel'))
    expect(selection()).toEqual([true, false])
    await rows.select(1)
    expect(selection()).toEqual([false, true])
    expect(rows.findAll('.ql-hint')).toEqual([])
  })

  it("turns the copied row's well into a check, with no chip", () => {
    const rows = mountRows({ results: [SNIPPET, PLAIN], isCopied: true })
    const [copied, other] = rows.findAll('li.ql-res')
    expect(copied?.classList.contains('copied')).toBe(true)
    expect(copied?.querySelector('.ql-mark svg')?.innerHTML).toBe(iconHtml('check'))
    expect(other?.querySelector('.ql-mark svg')?.innerHTML).toBe(iconHtml('file'))
    expect(rows.findAll('.ql-res-copied')).toEqual([])
  })

  it('draws a notice as a line of its own', () => {
    const notice = mountRows({ results: [NOTICE, CREATE], selected: 1 }).find('li.ql-notice')
    expect(notice.dataset['notice']).toBe('no-match')
    expect(textOf(notice)).toBe('No match')
    expect(notice.classList.contains('ql-res')).toBe(false)
  })

  it('draws a notice with no key blank', () => {
    expect(textOf(mountRows({ results: [{ kind: 'notice', id: 'x' }] }).find('li.ql-notice'))).toBe(
      ''
    )
  })

  it('trails a secret with a lock and a main-window snippet with an open mark', () => {
    const rows = mountRows({ results: [SECRET, MERMAID, PLAIN] }).findAll('li.ql-res')
    expect(rows.map((row) => row.querySelector('.ql-badge')?.getAttribute('data-badge'))).toEqual([
      'lock',
      'external-link',
      undefined
    ])
  })

  it('folds the library under a header with its snippet count and chevron', () => {
    const closed = mountRows({ results: [LIBRARY, FOLDED] })
    const header = closed.find('li.ql-res.section')
    expect(textOf(header.querySelector('.ql-name'))).toBe('Library')
    expect(textOf(header.querySelector('.ql-kind'))).toBe('1 snippet')
    expect(header.querySelector('.ql-mark svg')?.innerHTML).toBe(iconHtml('chevron-right'))
    expect(closed.findAll('li.ql-res')[1]?.classList.contains('sub')).toBe(true)
    const open = mountRows({ results: [{ ...LIBRARY, id: 'open' }], isLibraryOpen: true })
    const openMark = open.root.querySelector('li.ql-res.section .ql-mark svg')
    expect(openMark?.innerHTML).toBe(iconHtml('chevron-down'))
  })

  it('counts the matches a capped list leaves out, on a quiet row nothing chooses', () => {
    const rows = mountRows({ results: [PLAIN, { kind: 'more', id: '__more__', count: 950 }] })
    const more = rows.find('li.ql-more')
    expect(textOf(more)).toBe('950 more')
    expect(more.classList.contains('ql-res')).toBe(false)
    more.click()
    expect(rows.emissions('choose')).toEqual([])
  })

  it('chooses a row on a single click, and ignores the second click of a double', () => {
    const rows = mountRows({ results: [SNIPPET, PLAIN] })
    const second = rows.findAll('li.ql-res')[1]
    second?.dispatchEvent(new MouseEvent('click', { detail: 1 }))
    second?.dispatchEvent(new MouseEvent('click', { detail: 2 }))
    expect(rows.emissions('update:selected')).toEqual([[1]])
    expect(rows.emissions('choose')).toEqual([[1]])
  })

  it('scrolls the newly selected row into view', async () => {
    const rows = mountRows({ results: [SNIPPET, PLAIN] })
    await rows.select(1)
    await nextTick()
    expect(scrolled).toEqual([rows.findAll('li.ql-res')[1]])
  })
})
