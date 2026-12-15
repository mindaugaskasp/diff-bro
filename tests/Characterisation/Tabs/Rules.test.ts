import { describe, expect, it } from 'vitest'
import {
  MAX_LIVE_CHARS,
  MAX_TABS,
  MAX_TAB_NAME,
  OPEN_DEFAULTS,
  UNTITLED,
  adjacentTabId,
  blankSnapshot,
  canAddTab,
  cleanTabName,
  closePromptKeys,
  createSnippetTab,
  createTab,
  droppedTabsText,
  firstLineOf,
  hasContent,
  isBlank,
  isHalfLoaded,
  isOverflowing,
  isSnippetTab,
  nextActiveId,
  nextActiveIdAfterClosing,
  recyclableTab,
  stripTabs,
  tabCost,
  tabForEntry,
  tabForSnippet,
  tabLabel,
  tabNameFor,
  tabTitle,
  tabsCost,
  tabsFullText,
  withoutSides
} from './rulesSubject'

const fileAt = (name: string): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content: 'x'
})

const pastedPair = (left: string, right: string): object => ({
  mode: 'files',
  left: { path: null, name: 'Left (pasted)', content: left },
  right: { path: null, name: 'Right (pasted)', content: right }
})

const fileTab = (): ReturnType<typeof createTab> =>
  createTab({ mode: 'files', left: fileAt('a.json'), right: fileAt('b.json') })

describe('an empty comparison', () => {
  it('is spelled out in full, in files mode and split view', () => {
    expect(blankSnapshot()).toEqual({
      mode: 'files',
      left: null,
      right: null,
      pasteLeft: '',
      pasteRight: '',
      pasteLeftFile: null,
      pasteRightFile: null,
      pasteLeftName: '',
      pasteRightName: '',
      renderSideBySide: true,
      ignoreTrimWhitespace: false,
      semanticView: false
    })
  })

  it('carries over how the last one was viewed', () => {
    const carried = blankSnapshot({ renderSideBySide: false, ignoreTrimWhitespace: true })
    expect([carried['renderSideBySide'], carried['ignoreTrimWhitespace']]).toEqual([false, true])
  })
})

describe('what a tab is called', () => {
  it('is both sides of its comparison, or the one side it has', () => {
    expect(tabTitle({ left: fileAt('a.json'), right: fileAt('b.json') })).toBe('a.json ↔ b.json')
    expect(tabTitle({ left: fileAt('only.txt') })).toBe('only.txt')
    expect(tabTitle({ right: fileAt('other.txt') })).toBe('other.txt')
  })

  it('reads a file dropped on a paste side as that side', () => {
    expect(tabTitle({ mode: 'paste', pasteLeftFile: fileAt('dropped.md') })).toBe('dropped.md')
    expect(tabTitle({ left: fileAt('a.txt'), pasteRightFile: fileAt('d.md') })).toBe('a.txt ↔ d.md')
  })

  it('is Pasted text for text typed in, and Untitled for nothing at all', () => {
    expect(tabTitle({ mode: 'paste', pasteLeft: 'hello' })).toBe('Pasted text')
    expect(tabTitle({ mode: 'paste', pasteRight: 'hello' })).toBe('Pasted text')
    expect(tabTitle({ mode: 'files', pasteLeft: 'hello' })).toBe('Untitled')
    expect(tabTitle({ mode: 'paste', pasteLeft: '', pasteRight: '' })).toBe('Untitled')
    expect([tabTitle({}), tabTitle(undefined), UNTITLED]).toEqual([
      'Untitled',
      'Untitled',
      'Untitled'
    ])
  })

  it('is the first line that says something, where both sides were pasted', () => {
    expect(tabTitle(pastedPair('prod-left', 'prod-right'))).toBe('prod-left')
    expect(tabTitle(pastedPair('\n\n  hello world  \nmore', 'x'))).toBe('hello world')
    expect(tabTitle(pastedPair('   ', 'right-only'))).toBe('right-only')
    expect(tabTitle(pastedPair('[\n  {\n    "id": 1,\n    "name": "D"', 'x'))).toBe('"id": 1,')
    expect(tabTitle(pastedPair('---\n\nname: web\n', 'x'))).toBe('name: web')
  })

  it('is Pasted text where what was pasted is empty, or only punctuation', () => {
    expect(tabTitle(pastedPair('', ''))).toBe('Pasted text')
    expect(tabTitle(pastedPair('[\n]\n', '{}'))).toBe('Pasted text')
  })

  it('is the two names where a real file is called what a pasted side is', () => {
    const real = {
      left: { path: '/tmp/Left (pasted)', name: 'Left (pasted)', content: 'a' },
      right: { path: '/tmp/Right (pasted)', name: 'Right (pasted)', content: 'b' }
    }
    expect(tabTitle(real)).toBe('Left (pasted) ↔ Right (pasted)')
    expect(tabTitle({ ...pastedPair('one', 'two'), right: fileAt('b.txt') })).toBe(
      'Left (pasted) ↔ b.txt'
    )
  })
})

describe('the first line of a text that says something', () => {
  it('is cut at twenty-four characters, with a mark that it was', () => {
    expect(firstLineOf('x'.repeat(24))).toBe('x'.repeat(24))
    expect(firstLineOf('x'.repeat(25))).toBe(`${'x'.repeat(23)}…`)
  })

  it('holds a letter or a digit, of any script, and is none otherwise', () => {
    expect(firstLineOf('{\n  予算\n}')).toBe('予算')
    expect(firstLineOf('--\n7')).toBe('7')
    expect([firstLineOf('{}\n[]'), firstLineOf(''), firstLineOf(null)]).toEqual(['', '', ''])
  })
})

describe('a new tab', () => {
  it('is called by its comparison, unsaved, with an id of its own', () => {
    const tab = fileTab()
    expect(tab).toMatchObject({ title: 'a.json ↔ b.json', diffSaved: false, transient: false })
    expect(new Set([createTab().id, createTab().id, tab.id]).size).toBe(3)
    expect(createTab().snapshot).toEqual(blankSnapshot())
  })

  it('is saved, or a throwaway of git’s, where it is made so', () => {
    const tab = createTab(blankSnapshot(), { diffSaved: true, transient: true })
    expect(tab).toMatchObject({ diffSaved: true, transient: true })
  })

  it('opens unsaved, on any blank tab there is, by default', () => {
    expect(OPEN_DEFAULTS).toEqual({
      diffSaved: false,
      entryId: null,
      reuseBlank: true,
      name: '',
      transient: false
    })
  })
})

describe('a snippet in a tab', () => {
  it('is called by the name it was given, never by what it holds', () => {
    expect(createSnippetTab({ snippetId: 's1', title: 'Notes' })).toMatchObject({
      kind: 'snippet',
      title: 'Notes',
      diffSaved: true,
      dirty: false,
      snippet: { id: 's1', initial: null }
    })
    const draft = createSnippetTab({ snippetId: null, initial: { content: 'sk-live-123' } })
    expect([draft.title, draft.snippet?.id]).toEqual(['', null])
  })

  it('is a snippet tab, and never a blank one though it holds no comparison', () => {
    const tab = createSnippetTab({ snippetId: 's1' })
    expect([isSnippetTab(tab), isBlank(tab)]).toEqual([true, false])
    expect([isSnippetTab(fileTab()), isSnippetTab(undefined)]).toEqual([false, false])
  })

  it('is found by the snippet it holds', () => {
    const tabs = [fileTab(), createSnippetTab({ snippetId: 's1' })]
    expect(tabForSnippet(tabs, 's1')).toBe(tabs[1])
    expect([
      tabForSnippet(tabs, 's2'),
      tabForSnippet(tabs, null),
      tabForSnippet(null, 's1')
    ]).toEqual([undefined, undefined, undefined])
  })
})

describe('the name a reader types for a tab', () => {
  it('is shown over the one its comparison gives it, and falls back to that', () => {
    const tab = fileTab()
    expect(tabLabel(tab)).toBe('a.json ↔ b.json')
    expect(tabLabel({ ...tab, customTitle: 'prod vs staging' })).toBe('prod vs staging')
    expect(tabLabel({ ...tab, customTitle: '' })).toBe('a.json ↔ b.json')
    expect([tabLabel(undefined), tabLabel({})]).toEqual(['Untitled', 'Untitled'])
  })

  it('is tidied and cut to forty characters', () => {
    expect(cleanTabName('  prod   vs  staging ')).toBe('prod vs staging')
    expect(cleanTabName('x'.repeat(200))).toHaveLength(MAX_TAB_NAME)
    expect(MAX_TAB_NAME).toBe(40)
    expect([cleanTabName('   '), cleanTabName(undefined)]).toEqual(['', ''])
  })

  it('keeps letters and digits of any script, spaces, hyphens and underscores, and nothing else', () => {
    expect(cleanTabName('report: Q3 (final)')).toBe('report Q3 final')
    expect(cleanTabName('<script>alert(1)</script>')).toBe('scriptalert1script')
    expect(cleanTabName('a  *  b')).toBe('a b')
    expect(cleanTabName('prod-vs-staging release_2026')).toBe('prod-vs-staging release_2026')
    expect([cleanTabName('Résumé'), cleanTabName('予算'), cleanTabName('*/')]).toEqual([
      'Résumé',
      '予算',
      ''
    ])
  })

  it('is kept as the library has it for a saved comparison, and tidied for any other', () => {
    expect(tabNameFor({}, 'a.json ↔ b.json')).toBe('ajson bjson')
    expect(tabNameFor({ entryId: 'e1' }, ' a.json ↔ b.json ')).toBe('a.json ↔ b.json')
    expect(tabNameFor({ entryId: 'e1' }, undefined)).toBe('')
  })
})

const THREE = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('which tab is shown', () => {
  it('is the one beside, and none past either end', () => {
    expect([adjacentTabId(THREE, 'b', 1), adjacentTabId(THREE, 'b', -1)]).toEqual(['c', 'a'])
    expect([adjacentTabId(THREE, 'c', 1), adjacentTabId(THREE, 'a', -1)]).toEqual([null, null])
    expect([
      adjacentTabId([], 'a', 1),
      adjacentTabId(THREE, 'nope', 1),
      adjacentTabId(null, 'a', 1)
    ]).toEqual([null, null, null])
  })

  it('stays where it is when another tab closes', () => {
    expect(nextActiveId(THREE, 'a', 'b')).toBe('b')
    expect(nextActiveId(THREE, 'a', 'gone')).toBeNull()
  })

  it('moves right when the one shown closes, then left, then nowhere', () => {
    expect(nextActiveId(THREE, 'b', 'b')).toBe('c')
    expect(nextActiveId(THREE, 'c', 'c')).toBe('b')
    expect(nextActiveId([{ id: 'a' }], 'a', 'a')).toBeNull()
    expect(nextActiveId(THREE, 'gone', 'gone')).toBe('gone')
  })

  it('moves to the nearest tab left standing when several close at once', () => {
    const five = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'e' }]
    expect(nextActiveIdAfterClosing(five, ['a', 'e'], 'c')).toBe('c')
    expect(nextActiveIdAfterClosing(five, ['b', 'c'], 'b')).toBe('d')
    expect(nextActiveIdAfterClosing(five, ['c', 'd', 'e'], 'd')).toBe('b')
    expect(nextActiveIdAfterClosing(five, ['a', 'b', 'c', 'd', 'e'], 'c')).toBeNull()
    expect(nextActiveIdAfterClosing(null, null, 'c')).toBeNull()
    expect(nextActiveIdAfterClosing(five, null, 'c')).toBe('c')
  })

  it('is one already holding a saved comparison, so that is not opened twice', () => {
    const tabs = [{ id: 'a', entryId: 'v1' }, { id: 'b' }]
    expect(tabForEntry(tabs, 'v1')).toBe(tabs[0])
    expect([tabForEntry(tabs, 'v2'), tabForEntry(tabs, null), tabForEntry(null, 'v1')]).toEqual([
      undefined,
      undefined,
      undefined
    ])
  })

  it('may be taken over by git where it holds a throwaway and is not the one shown', () => {
    const tabs = [{ id: 'a', transient: true }, { id: 'b' }, { id: 'c', transient: true }]
    expect(recyclableTab(tabs, 'a')).toBe(tabs[2])
    expect(recyclableTab(tabs, 'b')).toBe(tabs[0])
    expect([recyclableTab([{ id: 'a' }], 'b'), recyclableTab(null, 'b')]).toEqual([null, null])
  })
})

describe('a tab with nothing in it', () => {
  it('is blank, whatever its mode', () => {
    expect(isBlank(createTab())).toBe(true)
    expect(isBlank({ snapshot: { mode: 'paste', pasteLeft: '', pasteRight: '' } })).toBe(true)
    expect(isBlank(undefined)).toBe(true)
  })

  it('is not blank once a side holds a file or text, in either mode', () => {
    expect(isBlank({ snapshot: { left: fileAt('a.txt') } })).toBe(false)
    expect(isBlank({ snapshot: { mode: 'paste', pasteRight: 'typed' } })).toBe(false)
    expect(isBlank({ snapshot: { pasteLeftFile: fileAt('d.md') } })).toBe(false)
    expect(hasContent({ mode: 'paste', left: fileAt('a.txt') })).toBe(true)
    expect(hasContent({ mode: 'files', pasteLeft: 'typed' })).toBe(true)
    expect(hasContent({ right: fileAt('b.txt') })).toBe(true)
    expect(hasContent({ pasteRightFile: fileAt('d.md') })).toBe(true)
    expect([hasContent({ mode: 'paste', pasteLeft: '' }), hasContent(undefined)]).toEqual([
      false,
      false
    ])
  })

  it('is not drawn in the strip, unless it was asked for', () => {
    const blank = createTab()
    const tabs = [fileTab(), blank, createSnippetTab({ snippetId: 's1' })]
    expect(stripTabs(tabs).map((tab) => tab.id)).toEqual([tabs[0]?.id, tabs[2]?.id])
    expect(stripTabs([{ ...blank, untitled: true }])).toHaveLength(1)
    expect(stripTabs(null)).toEqual([])
  })

  it('is asked of the live document for the tab shown, whose own copy is stale', () => {
    const blank = createTab()
    const tabs = [fileTab(), blank]
    expect(stripTabs(tabs, { activeId: blank.id, hasContent: true })).toHaveLength(2)
    expect(stripTabs(tabs, { activeId: blank.id, hasContent: false })).toHaveLength(1)
    const snippet = createSnippetTab({ snippetId: 's1' })
    expect(stripTabs([snippet], { activeId: snippet.id, hasContent: false })).toHaveLength(1)
  })
})

describe('a tab with one side loaded', () => {
  it('is half loaded by its file slots alone, whatever was pasted', () => {
    expect(isHalfLoaded({ snapshot: { left: { name: 'a' }, right: null } })).toBe(true)
    expect(isHalfLoaded({ snapshot: { left: null, right: { name: 'b' } } })).toBe(true)
    expect(isHalfLoaded({ snapshot: { left: { name: 'a' }, right: { name: 'b' } } })).toBe(false)
    expect(isHalfLoaded({ snapshot: { left: null, right: null, pasteLeft: 'typed' } })).toBe(false)
    expect(isHalfLoaded({ snapshot: { left: { name: 'a' }, pasteLeft: 'typed' } })).toBe(true)
    expect(isHalfLoaded(undefined)).toBe(false)
  })

  it('loses its sides and nothing else when it is reset', () => {
    const half = { ...blankSnapshot(), left: fileAt('a.txt'), mode: 'paste', pasteLeft: 'draft' }
    expect(withoutSides(half)).toEqual({ ...blankSnapshot(), mode: 'paste', pasteLeft: 'draft' })
  })
})

const tabHolding = (snapshot: object): object => ({ id: 'x', snapshot })
const textOf = (length: number): string => 'x'.repeat(length)
const costing = (length: number): object => tabHolding({ left: { content: textOf(length) } })
const streamedTab = (): object =>
  tabHolding({ left: { kind: 'streamed', path: '/a' }, right: { kind: 'streamed', path: '/b' } })

describe('what the open tabs hold', () => {
  it('is the characters of every side, typed or loaded', () => {
    const files = { left: { content: textOf(100) }, right: { content: textOf(50) } }
    expect(tabCost(tabHolding(files))).toBe(150)
    expect(tabCost(tabHolding({ pasteLeft: textOf(30), pasteRight: textOf(20) }))).toBe(50)
    const dropped = {
      pasteLeftFile: { content: textOf(40) },
      pasteRightFile: { content: textOf(2) }
    }
    expect(tabCost(tabHolding(dropped))).toBe(42)
  })

  it('is the cells of a grid, and nothing for a streamed side or a side with no text', () => {
    const sheets = [
      {
        name: 'S',
        rows: [
          [1, 2, 3],
          [4, 5, 6]
        ]
      },
      { name: 'Empty', rows: [] }
    ]
    expect(tabCost(tabHolding({ left: { kind: 'spreadsheet', sheets } }))).toBe(6)
    expect(tabCost(tabHolding({ left: { kind: 'spreadsheet' } }))).toBe(0)
    expect(tabCost(streamedTab())).toBe(0)
    expect([
      tabCost(tabHolding({ left: { name: 'a' } })),
      tabCost(tabHolding({})),
      tabCost(undefined)
    ]).toEqual([0, 0, 0])
  })

  it('is added up across them', () => {
    expect(tabsCost([costing(10), costing(5)])).toBe(15)
    expect(tabsCost(null)).toBe(0)
  })
})

describe('whether another tab may open', () => {
  it('stops at sixteen tabs', () => {
    expect(MAX_TABS).toBe(16)
    expect([canAddTab([]), canAddTab(null)]).toEqual([true, true])
    expect(canAddTab(Array.from({ length: MAX_TABS - 1 }, streamedTab))).toBe(true)
    expect(canAddTab(Array.from({ length: MAX_TABS }, streamedTab))).toBe(false)
  })

  it('stops once the tabs hold as much text as one window can', () => {
    expect(MAX_LIVE_CHARS).toBe(96_000_000)
    expect(canAddTab([costing(MAX_LIVE_CHARS - 1)])).toBe(true)
    expect(canAddTab([costing(MAX_LIVE_CHARS)])).toBe(false)
  })

  it('says which of the two stopped it', () => {
    expect(tabsFullText(Array.from({ length: MAX_TABS }, () => costing(1)))).toBe(
      'That is the most comparisons at once (16)'
    )
    const full = 'These comparisons already hold about as much text as one window can'
    expect([tabsFullText([costing(MAX_LIVE_CHARS + 1)]), tabsFullText(null)]).toEqual([full, full])
  })
})

describe('what the app says of tabs', () => {
  it('is that comparisons too large to come back should be saved, in the number there are', () => {
    expect(droppedTabsText(1)).toBe(
      '1 open comparison is too large to reopen next launch — save it to keep it.'
    )
    expect(droppedTabsText(3)).toBe(
      '3 open comparisons are too large to reopen next launch — save them to keep them.'
    )
  })

  it('asks before closing unsaved work, in the words for what is closing', () => {
    const [snippet, comparison] = [{ kind: 'snippet' }, { kind: 'diff' }]
    expect(closePromptKeys([snippet])).toEqual({
      titleKey: 'tabCloseDialog.closeSnippet',
      bodyKey: 'tabCloseDialog.closingOneSnippet'
    })
    expect(closePromptKeys([comparison])).toEqual({
      titleKey: 'tabCloseDialog.closeComparison',
      bodyKey: 'tabCloseDialog.closingOne'
    })
    expect(closePromptKeys([comparison, comparison])).toEqual({
      titleKey: 'tabCloseDialog.closeComparisons',
      bodyKey: 'tabCloseDialog.closingMany'
    })
    expect(closePromptKeys([comparison, snippet])).toEqual({
      titleKey: 'tabCloseDialog.closeTabs',
      bodyKey: 'tabCloseDialog.closingManyTabs'
    })
  })
})

describe('a strip with more tabs than it shows', () => {
  it('overflows by more than a pixel, and not by a fraction of one', () => {
    expect(isOverflowing({ scrollWidth: 1600, clientWidth: 800 })).toBe(true)
    expect(isOverflowing({ scrollWidth: 801.5, clientWidth: 800 })).toBe(true)
    expect(isOverflowing({ scrollWidth: 801, clientWidth: 800 })).toBe(false)
    expect(isOverflowing({ scrollWidth: 800.4, clientWidth: 800 })).toBe(false)
    expect([isOverflowing(null), isOverflowing({})]).toEqual([false, false])
  })
})
