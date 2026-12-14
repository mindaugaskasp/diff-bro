import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { QuickLookRow } from '../../../../../src/Modules/QuickLook/Domain/QuickLookRow'
import LauncherResults from '../../../../../src/Modules/QuickLook/Renderer/Components/LauncherResults.vue'
import type { RowPaint } from '../../../../../src/Modules/QuickLook/Renderer/RowPaint'
import { type Mounted, mountComponent } from '../../../../Shared/Ui/mountComponent'

type Rows = Omit<Mounted<object>, 'setProps' | 'pinia'> & {
  readonly select: (row: number) => Promise<void>
}

interface Shown {
  readonly results: readonly QuickLookRow[]
  readonly selected?: number
  readonly isToolsOpen?: boolean
  readonly isCopied?: boolean
}

const PAINT: RowPaint = {
  tagColor: (tag) => (tag === 'work' ? '#ff0000' : null),
  iconOf: (lang) => (lang === 'json' ? 'braces' : 'file'),
  rowColorHex: (color) => (color === 'red' ? '#e5484d' : null),
  rowColorId: (color) => color ?? null,
  tagsBeforeMore: 2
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
const TOOLS: QuickLookRow = { kind: 'tools', id: 'tools', nameKey: 'quickLookFooter.new', count: 3 }
const LABEL: QuickLookRow = { kind: 'label', id: 'recent', nameKey: 'quickLookFooter.close' }
const CREATE: QuickLookRow = { kind: 'create', id: 'new', name: 'todo' }

function mountRows(shown: Shown): Rows {
  const mounted = mountComponent(LauncherResults, {
    results: shown.results,
    isCopied: shown.isCopied ?? false,
    copiedIndex: 0,
    isToolsOpen: shown.isToolsOpen ?? false,
    newKey: '⌘N',
    paint: PAINT,
    selected: shown.selected ?? 0
  })
  const { root, emissions, find, findAll, settle, unmount } = mounted
  const select = (row: number): Promise<void> => mounted.setProps({ selected: row })
  return { root, emissions, find, findAll, settle, unmount, select }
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
  it('says nothing matches when there are no rows', () => {
    expect(textOf(mountRows({ results: [] }).find('.ql-empty'))).toBe('No snippet or tool matches.')
  })

  it('draws a snippet with its kind icon, its colour and its tags as dots', () => {
    const row = mountRows({ results: [SNIPPET] }).find('li.ql-res')
    expect(row.dataset['color']).toBe('red')
    expect(row.style.getPropertyValue('--snip-color')).toBe('#e5484d')
    expect(row.querySelector('.ql-mark')?.className).toContain('glyph-well row-well')
    expect(row.querySelector('.ql-mark')?.getAttribute('data-hue')).toBe('snippet')
    expect(textOf(row.querySelector('.ql-name'))).toBe('Payload')
    const dots = row.querySelector('.ql-dots')
    expect(dots?.getAttribute('data-tip')).toBe('work, api')
    const tinted = [...(dots?.querySelectorAll<HTMLElement>('.tag-word') ?? [])]
    expect(tinted.map((dot) => dot.style.getPropertyValue('--tc'))).toEqual(['#ff0000', ''])
  })

  it('leaves a plain snippet uncoloured and dotless', () => {
    const row = mountRows({ results: [PLAIN] }).find('li.ql-res')
    expect(row.hasAttribute('data-color')).toBe(false)
    expect(row.getAttribute('style')).toBeNull()
    expect(row.querySelector('.ql-dots')).toBeNull()
  })

  it('names a tool from the catalogue, with its action, indented unless recent', () => {
    const rows = mountRows({ results: [COMMAND, RECENT], selected: 5 }).findAll('li.ql-res')
    expect(rows.map((row) => textOf(row.querySelector('.ql-name')))).toEqual(['Copy', 'Copy'])
    expect(rows.map((row) => textOf(row.querySelector('.ql-kind')))).toEqual(['Tool', 'Tool'])
    expect(rows.map((row) => row.classList.contains('sub'))).toEqual([true, false])
  })

  it('draws a group label, and the tools header with its count and fold chevron', () => {
    const rows = mountRows({ results: [LABEL, TOOLS], isToolsOpen: true, selected: 5 })
    expect(textOf(rows.find('li.ql-label'))).toBe('Close')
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

  it('marks the selected row with what Enter does on it', async () => {
    const rows = mountRows({ results: [SNIPPET, TOOLS] })
    expect(rows.findAll('li.ql-res').map((row) => row.classList.contains('sel'))).toEqual([
      true,
      false
    ])
    expect(textOf(rows.find('.ql-hint'))).toBe('Edit ↵')
    await rows.select(1)
    expect(textOf(rows.find('.ql-hint'))).toBe('Show ↵')
  })

  it('shows the copied chip on the copied row', () => {
    const rows = mountRows({ results: [SNIPPET], isCopied: true })
    expect(rows.find('li.ql-res').classList.contains('copied')).toBe(true)
    expect(textOf(rows.find('.ql-res-copied'))).toBe('Copied')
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
