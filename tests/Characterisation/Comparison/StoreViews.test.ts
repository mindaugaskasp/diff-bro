import { describe, expect, it } from 'vitest'
import { type ComparisonStore, type Side, fileAt, openComparison } from './storeSubject'

const lock = (versions: Record<string, string>): string =>
  JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { dependencies: versions },
      ...Object.fromEntries(
        Object.entries(versions).map(([name, version]) => [`node_modules/${name}`, { version }])
      )
    }
  })

const DIAGRAM = 'flowchart TD\n  A --> B\n'

function loadedWith(left: Side, right: Side): ComparisonStore {
  const { store } = openComparison()
  store.receive('left', left)
  store.receive('right', right)
  return store
}

// The viewer is asked for before the semantic kind, as the app asks.
function viewOf(store: ComparisonStore): unknown[] {
  const viewer = store.comparableKind()
  return [store.semanticView, store.semanticKind(), viewer, store.structureLabelKey()]
}

describe('comparing as data', () => {
  it('is offered for two sides of one structured format, and opened only when asked', () => {
    const store = loadedWith(fileAt('a.json', '{"a":1}'), fileAt('b.json', '{"a":2}'))
    expect([store.structuredFormat(), store.canCompareStructure()]).toEqual(['json', true])
    expect(viewOf(store)).toEqual([false, null, 'text', 'appToolbar.structure'])
    expect(store.structureDiff()?.stats).toEqual({ added: 0, removed: 0, changed: 1 })
    store.semanticView = true
    expect(viewOf(store)).toEqual([true, 'tree', 'tree', 'appToolbar.structure'])
  })

  it('is not offered across formats, for plain text, or before both sides are there', () => {
    const mixed = loadedWith(fileAt('a.json', '{"a":1}'), fileAt('b.xml', '<a/>'))
    expect([mixed.structuredFormat(), mixed.canCompareStructure(), mixed.structureDiff()]).toEqual([
      null,
      false,
      null
    ])
    mixed.semanticView = true
    expect(viewOf(mixed)).toEqual([true, null, 'text', 'appToolbar.structure'])
    const { store } = openComparison()
    store.receive('left', fileAt('a.json', '{"a":1}'))
    expect([store.structuredFormat(), store.delimitedFormat()]).toEqual([null, null])
  })

  it('is not offered for a side that holds no text', () => {
    const store = loadedWith(fileAt('a.json', '{"a":1}'), {
      path: '/big',
      name: 'b.json',
      kind: 'streamed'
    })
    expect([store.structuredFormat(), store.delimitedFormat(), store.canCompareDiagram()]).toEqual([
      null,
      null,
      false
    ])
  })
})

describe('delimited text as a grid', () => {
  const left = fileAt('a.csv', 'k,v\na,1\n')
  const right = fileAt('b.csv', 'k,v\na,2\n')

  it('opens as a grid without being asked, and goes back to text', () => {
    const store = loadedWith(left, right)
    expect([store.delimitedFormat(), store.canCompareStructure()]).toEqual([',', true])
    expect(viewOf(store)).toEqual([true, 'spreadsheet', 'spreadsheet', 'appToolbar.structureGrid'])
    expect(store.isSpreadsheet()).toBe(false)
    store.semanticView = false
    expect(viewOf(store)).toEqual([false, null, 'text', 'appToolbar.structureGrid'])
  })

  it('hands the grid viewer both sides parsed, and nothing while it reads as text', () => {
    const store = loadedWith(left, right)
    expect(store.gridSheets().left).toMatchObject([
      {
        rows: [
          ['k', 'v'],
          ['a', 1]
        ]
      }
    ])
    expect(store.gridSheets().right).toMatchObject([
      {
        rows: [
          ['k', 'v'],
          ['a', 2]
        ]
      }
    ])
    store.semanticView = false
    expect(store.gridSheets()).toEqual({ left: [], right: [] })
  })
})

describe('diagrams as pictures', () => {
  it('opens two Mermaid sides as a picture without being asked', () => {
    const store = loadedWith(fileAt('a.mmd', DIAGRAM), fileAt('b.mmd', `${DIAGRAM}  B --> C\n`))
    expect(store.canCompareDiagram()).toBe(true)
    expect(viewOf(store)).toEqual([true, 'diagram', 'diagram', 'appToolbar.structureDiagram'])
    store.semanticView = false
    expect(viewOf(store)).toEqual([false, null, 'text', 'appToolbar.structureDiagram'])
  })

  it('is not offered with one diagram, or one side too large to hold', () => {
    expect(loadedWith(fileAt('a.mmd', DIAGRAM), fileAt('b.txt')).canCompareDiagram()).toBe(false)
    const { store } = openComparison()
    store.receive('left', fileAt('a.mmd', DIAGRAM))
    expect(store.canCompareDiagram()).toBe(false)
  })

  it('opens what was pasted as a picture too', () => {
    const { store } = openComparison()
    store.mode = 'paste'
    store.pasteLeft = DIAGRAM
    store.pasteRight = `${DIAGRAM}  B --> C\n`
    store.comparePasted()
    expect(viewOf(store)).toEqual([true, 'diagram', 'diagram', 'appToolbar.structureDiagram'])
  })

  it('reopens a saved one as it recorded, or as a picture where it recorded nothing', () => {
    const sides = { left: fileAt('a.mmd', DIAGRAM), right: fileAt('b.mmd', DIAGRAM) }
    const { store } = openComparison()
    store.restore(sides)
    expect(store.semanticView).toBe(true)
    store.restore({ ...sides, semanticView: false })
    expect(store.semanticView).toBe(false)
    store.restore({ ...sides, semanticView: true })
    expect(store.semanticView).toBe(true)
    store.restore({ left: fileAt('a.txt'), right: fileAt('b.txt') })
    expect(store.semanticView).toBe(false)
  })
})

describe('lockfiles as dependencies', () => {
  const left = {
    path: '/a/package-lock.json',
    name: 'package-lock.json',
    content: lock({ vue: '3.4.0', gone: '1.0.0' })
  }
  const right = {
    path: '/b/package-lock.json',
    name: 'package-lock.json',
    content: lock({ vue: '3.5.0' })
  }

  it('opens two lockfiles of one ecosystem as dependencies, ahead of the tree they also are', () => {
    const store = loadedWith(left, right)
    expect([store.canCompareDeps(), store.structuredFormat()]).toEqual([true, 'json'])
    expect(viewOf(store)).toEqual([true, 'deps', 'deps', 'appToolbar.structureDeps'])
    expect(store.lockPair()).toMatchObject({ left: { kind: 'npm' }, right: { kind: 'npm' } })
    store.semanticView = false
    expect(store.comparableKind()).toBe('text')
  })

  it('is not offered for one lockfile, two ecosystems, or one that does not parse', () => {
    expect(loadedWith(left, fileAt('notes.txt')).canCompareDeps()).toBe(false)
    expect(
      loadedWith(left, { name: 'go.sum', content: 'github.com/a/b v1.2.3 h1:abc=' }).lockPair()
    ).toBeNull()
    expect(
      loadedWith(left, { name: 'package-lock.json', content: '{not json' }).canCompareDeps()
    ).toBe(false)
  })
})

describe('the offer to format', () => {
  const ugly = '{"a":1}'

  it('is made for a side that is JSON or XML and not yet pretty', () => {
    const store = loadedWith(fileAt('a.json', ugly), fileAt('b.txt', 'plain'))
    expect([store.leftFormatHint(), store.rightFormatHint()]).toEqual([
      { kind: 'json', isValid: true },
      null
    ])
    expect(store.formatBanner()).toEqual({
      message: 'Left looks like JSON — pretty-print?',
      isInvalid: false,
      canFormatBoth: false,
      formatSide: 'left',
      formatLabel: 'Format',
      dismissSides: ['left']
    })
    const pretty = loadedWith(
      fileAt('a.json', '{\n  "a": 1\n}'),
      fileAt('b.xml', '<a><b>1</b></a>')
    )
    expect([pretty.leftFormatHint(), pretty.rightFormatHint()]).toEqual([
      null,
      { kind: 'xml', isValid: true }
    ])
  })

  it('says where a malformed side does not parse, and offers nothing to press', () => {
    const store = loadedWith(fileAt('a.json', '{"a":}'), fileAt('b.json', '{"a":}'))
    expect(store.leftFormatHint()).toMatchObject({ kind: 'json', isValid: false })
    expect(store.formatBanner()).toMatchObject({
      isInvalid: true,
      canFormatBoth: false,
      formatSide: null
    })
    store.formatSide('left')
    expect([store.left?.content, store.left?.edited]).toEqual(['{"a":}', undefined])
  })

  it('formats one side in place, keeping what the file held, as unsaved work', () => {
    const store = loadedWith(fileAt('a.json', ugly), fileAt('b.xml', '<a><b>1</b></a>'))
    store.markSaved()
    store.formatSide('left')
    expect(store.left).toEqual({
      ...fileAt('a.json', '{\n  "a": 1\n}'),
      edited: true,
      diskContent: ugly
    })
    expect([store.diffSaved, store.leftFormatHint(), store.right?.edited]).toEqual([
      false,
      null,
      undefined
    ])
    store.formatSide('right')
    expect(store.right?.content).toBe('<a>\n  <b>1</b>\n</a>')
  })

  it('formats both sides at once where both parse', () => {
    const store = loadedWith(fileAt('a.json', ugly), fileAt('b.json', '[1,2]'))
    expect(store.formatBanner()).toMatchObject({
      message: 'Both sides look like JSON — pretty-print?',
      canFormatBoth: true
    })
    store.formatBoth()
    expect([store.left?.content, store.right?.content, store.formatBanner()]).toEqual([
      '{\n  "a": 1\n}',
      '[\n  1,\n  2\n]',
      null
    ])
  })

  it('stays dismissed for a side until its content changes', () => {
    const store = loadedWith(fileAt('a.json', ugly), fileAt('b.json', '[1,2]'))
    store.dismissFormatHint('left')
    expect([store.leftFormatHint(), store.rightFormatHint()?.kind]).toEqual([null, 'json'])
    store.dismissFormatHints(['left', 'right'])
    expect([store.formatBanner(), store.dismissedFormatHint]).toEqual([
      null,
      { left: ugly, right: '[1,2]' }
    ])
    store.receive('left', fileAt('a.json', '{"a":2}'))
    expect(store.leftFormatHint()).toEqual({ kind: 'json', isValid: true })
  })

  it('does nothing for a side that is not there', () => {
    const { store } = openComparison()
    store.formatSide('left')
    store.dismissFormatHint('right')
    expect([store.left, store.dismissedFormatHint, store.formatBanner()]).toEqual([
      null,
      { left: null, right: null },
      null
    ])
  })
})
