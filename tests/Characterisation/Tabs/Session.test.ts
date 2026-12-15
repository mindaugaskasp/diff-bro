import { describe, expect, it } from 'vitest'
import {
  EMPTY_ENVELOPE,
  MAX_SESSION_BYTES,
  MAX_TABS,
  MAX_TAB_BYTES,
  SESSION_AAD,
  SESSION_VERSION,
  type Snapshot,
  blankSnapshot,
  createSnippetTab,
  createTab,
  envelopeOf,
  isSnippetTab,
  packSession,
  sessionOf,
  snapshotOf,
  tabFromStored
} from './rulesSubject'

const sideAt = (name: string, content = 'x'): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content
})

const snapshotWith = (over: object = {}): Snapshot => ({ ...blankSnapshot(), ...over })

const PAIR = { left: sideAt('a.txt'), right: sideAt('b.txt') }

const tabOf = (id: string, over: object = {}): object => ({
  id,
  title: id,
  customTitle: '',
  entryId: null,
  diffSaved: false,
  snapshot: snapshotWith(PAIR),
  ...over
})

const roundTrip = (...given: Parameters<typeof packSession>): ReturnType<typeof sessionOf> =>
  sessionOf(JSON.stringify(packSession(...given)))

describe('what of the open tabs is kept', () => {
  it('is every tab that holds something, with the one shown marked', () => {
    const packed = packSession([tabOf('tab-1'), tabOf('tab-2')], 'tab-2')
    expect([packed?.version, SESSION_VERSION]).toEqual([1, 1])
    expect(packed?.tabs.map((tab) => tab['active'])).toEqual([false, true])
    expect(packed?.tabs[0]).toEqual({
      customTitle: '',
      entryId: null,
      diffSaved: false,
      snapshot: snapshotWith(PAIR),
      active: false
    })
  })

  it('is nothing where nothing is open, so a cleared window comes back clean', () => {
    expect(packSession([tabOf('tab-1', { snapshot: blankSnapshot() })], 'tab-1')).toBeNull()
    expect([packSession([], null), packSession(undefined, null)]).toEqual([null, null])
  })

  it('is never the tour’s sample, saved or not', () => {
    const samples = [
      tabOf('tab-1', { sample: true }),
      tabOf('tab-2', { sample: true, diffSaved: true })
    ]
    expect(packSession(samples, 'tab-1')).toBeNull()
  })

  it('is taken of the live document for the tab shown, whose own copy is stale', () => {
    const stale = [
      tabOf('tab-1', {
        snapshot: snapshotWith({ left: sideAt('old.txt'), right: sideAt('b.txt') })
      })
    ]
    const live = {
      snapshot: snapshotWith({ left: sideAt('new.txt'), right: sideAt('b.txt') }),
      diffSaved: true
    }
    const kept = packSession(stale, 'tab-1', live)?.tabs[0]
    expect([kept?.snapshot?.['left'], kept?.['diffSaved']]).toEqual([sideAt('new.txt'), true])
  })

  it('leaves the tab shown out where the live document is empty', () => {
    const live = { snapshot: blankSnapshot(), diffSaved: false }
    const packed = packSession([tabOf('tab-1'), tabOf('tab-2')], 'tab-2', live)
    expect(packed?.tabs.map((tab) => tab['active'])).toEqual([false])
  })

  it('holds the name a reader typed, and the saved comparison a tab is of', () => {
    const named = [tabOf('tab-1', { customTitle: 'prod vs staging', entryId: 'entry-9' })]
    expect(packSession(named, 'tab-1')?.tabs[0]).toMatchObject({
      customTitle: 'prod vs staging',
      entryId: 'entry-9'
    })
    expect(
      packSession([tabOf('tab-1', { customTitle: 7, entryId: '' })], 'tab-1')?.tabs[0]
    ).toMatchObject({ customTitle: '', entryId: null })
  })
})

const heavyTab = (id: string, length: number): object =>
  tabOf(id, {
    snapshot: snapshotWith({
      left: sideAt(`${id}.txt`, 'x'.repeat(length)),
      right: sideAt('b.txt')
    })
  })

describe('what is too large to keep', () => {
  it('is left out whole, and counted, where one tab is past what a tab may be', () => {
    expect([MAX_TAB_BYTES, MAX_SESSION_BYTES]).toEqual([2_000_000, 5_000_000])
    const packed = packSession([heavyTab('huge', MAX_TAB_BYTES + 1), tabOf('tab-2')], 'tab-2')
    expect([packed?.tabs.length, packed?.dropped]).toEqual([1, 1])
    expect(packed?.tabs[0]?.snapshot?.['left']).toEqual(sideAt('a.txt'))
  })

  it('is every tab past what the whole session may be, and the rest is kept', () => {
    const big = Math.floor(MAX_TAB_BYTES * 0.9)
    const many = Array.from({ length: 8 }, (_unused, place) =>
      heavyTab(`t${place.toString()}`, big)
    )
    const packed = packSession(many, 't0')
    expect([packed?.tabs.length, packed?.dropped]).toEqual([2, 6])
    expect(JSON.stringify(packed).length).toBeLessThanOrEqual(MAX_SESSION_BYTES)
  })

  it('goes on to a smaller tab after one that did not fit', () => {
    const big = Math.floor(MAX_TAB_BYTES * 0.9)
    const tabs = [heavyTab('a', big), heavyTab('b', big), heavyTab('c', big), tabOf('small')]
    expect(packSession(tabs, 'a')?.tabs.map((tab) => tab.snapshot?.['left'])).toHaveLength(3)
  })

  it('counts nothing where everything fits, and never a blank tab', () => {
    const packed = packSession(
      [tabOf('tab-1'), { id: 'blank', snapshot: blankSnapshot() }],
      'tab-1'
    )
    expect([packed?.tabs.length, packed?.dropped]).toEqual([1, 0])
  })
})

const halfTab = (over: object = {}): object =>
  tabOf('tab-1', {
    snapshot: snapshotWith({
      left: sideAt('a.txt'),
      right: null,
      mode: 'paste',
      pasteLeft: 'the draft I was writing',
      renderSideBySide: false,
      ignoreTrimWhitespace: true,
      ...over
    })
  })

describe('a tab with one side loaded, kept', () => {
  it('loses the one file and keeps the text, the mode and the view', () => {
    expect(packSession([halfTab()], 'tab-1')?.tabs[0]?.snapshot).toEqual(
      snapshotWith({
        mode: 'paste',
        pasteLeft: 'the draft I was writing',
        renderSideBySide: false,
        ignoreTrimWhitespace: true
      })
    )
  })

  it('is left out where the one file was all it held, and is not counted as lost', () => {
    const bare = tabOf('tab-1', { snapshot: snapshotWith({ left: sideAt('a.txt') }) })
    expect(packSession([bare], 'tab-1')).toBeNull()
    expect(packSession([bare, tabOf('tab-2')], 'tab-2')?.dropped).toBe(0)
  })

  it('still wears the name a reader gave it', () => {
    const named = { ...halfTab(), customTitle: 'prod vs staging' }
    expect(packSession([named], 'tab-1')?.tabs[0]?.['customTitle']).toBe('prod vs staging')
  })
})

const fileTab = (): object => createTab(snapshotWith(PAIR))

const storedWith = (snippetId: unknown): string =>
  JSON.stringify({ version: 1, tabs: [{ kind: 'snippet', snippetId }] })

describe('a snippet tab, kept', () => {
  it('is its snippet’s id and nothing of its name or its text', () => {
    const saved = createSnippetTab({ snippetId: 's1', title: 'Notes' })
    const draft = createSnippetTab({ snippetId: null, initial: { content: 'secret body' } })
    const packed = packSession([fileTab(), saved, draft], saved.id)
    expect(packed?.tabs[1]).toEqual({ kind: 'snippet', snippetId: 's1', active: true })
    expect(packed?.tabs).toHaveLength(2)
    expect(JSON.stringify(packed)).not.toMatch(/secret body|Notes/u)
  })

  it('comes back as a snippet tab, shown where it was', () => {
    const saved = createSnippetTab({ snippetId: 's1' })
    const read = roundTrip([fileTab(), saved], saved.id)
    const restored = tabFromStored(read?.tabs[1] ?? {})
    expect([isSnippetTab(restored), restored.snippet?.id, read?.tabs[1]?.['active']]).toEqual([
      true,
      's1',
      true
    ])
  })

  it('is dropped where what was stored names no snippet', () => {
    expect([sessionOf(storedWith(42)), sessionOf(storedWith(''))]).toEqual([null, null])
  })
})

const viewRead = (view: unknown): unknown => {
  const packed = packSession([tabOf('tab-1')], 'tab-1')
  const tabs = packed?.tabs.map((tab) => ({
    ...tab,
    snapshot: { ...tab.snapshot, semanticView: view }
  }))
  const read = sessionOf(JSON.stringify({ version: SESSION_VERSION, tabs }))
  return read?.tabs[0]?.snapshot?.['semanticView']
}

describe('the open tabs, read back', () => {
  it('are what was kept', () => {
    const session = roundTrip([tabOf('tab-1'), tabOf('tab-2', { customTitle: 'second' })], 'tab-2')
    expect(session?.tabs).toMatchObject([
      { customTitle: '', entryId: null, diffSaved: false, active: false },
      { customTitle: 'second', entryId: null, diffSaved: false, active: true }
    ])
    expect(session?.tabs[0]?.snapshot?.['left']).toEqual(sideAt('a.txt'))
  })

  it('hold pasted text, which is nowhere else, and a grid', () => {
    const pasted = tabOf('tab-1', {
      snapshot: snapshotWith({ mode: 'paste', pasteLeft: 'one', pasteRight: 'two' })
    })
    expect(roundTrip([pasted], 'tab-1')?.tabs[0]?.snapshot).toMatchObject({
      mode: 'paste',
      pasteLeft: 'one',
      pasteRight: 'two'
    })
    const sheets = [{ name: 'Sheet1', rows: [['a', 1]] }]
    const grid = { path: '/tmp/a.xlsx', name: 'a.xlsx', kind: 'spreadsheet', sheets }
    const gridTab = tabOf('tab-1', {
      snapshot: snapshotWith({ left: grid, right: sideAt('b.xlsx') })
    })
    expect(roundTrip([gridTab], 'tab-1')?.tabs[0]?.snapshot?.['left']).toEqual(grid)
  })

  it('are nothing for what is no session of this version', () => {
    expect([sessionOf('not json'), sessionOf(undefined), sessionOf('null')]).toEqual([
      null,
      null,
      null
    ])
    expect(sessionOf(JSON.stringify({ version: 99, tabs: [tabOf('tab-1')] }))).toBeNull()
    expect(sessionOf(JSON.stringify({ version: SESSION_VERSION, tabs: 'nope' }))).toBeNull()
    expect(sessionOf(JSON.stringify({ version: SESSION_VERSION, tabs: [] }))).toBeNull()
  })

  it('leave out what holds no comparison', () => {
    const stored = {
      version: SESSION_VERSION,
      tabs: [
        { snapshot: blankSnapshot() },
        null,
        'nope',
        {},
        { snapshot: { left: sideAt('a.txt') } }
      ]
    }
    const session = sessionOf(JSON.stringify(stored))
    expect(session?.tabs.map((tab) => tab.snapshot?.['left'])).toEqual([sideAt('a.txt')])
  })

  it('are sixteen at the most', () => {
    const tabs = Array.from({ length: MAX_TABS + 3 }, (_unused, place) => ({
      snapshot: { left: sideAt(`f${place.toString()}.txt`) }
    }))
    expect(sessionOf(JSON.stringify({ version: SESSION_VERSION, tabs }))?.tabs).toHaveLength(
      MAX_TABS
    )
  })

  it('know a view that was never recorded from one that was off', () => {
    expect([viewRead(undefined), viewRead(true), viewRead(false), viewRead('yes')]).toEqual([
      undefined,
      true,
      false,
      undefined
    ])
  })
})

describe('a stored comparison, read back', () => {
  it('is put into the shape a comparison is restored from, whatever a hand did to the file', () => {
    expect(
      snapshotOf({
        mode: 'sideways',
        left: { name: 42, content: 'a', path: null, junk: 'dropped' },
        right: 'not an object',
        pasteLeft: 7,
        pasteLeftName: 'L',
        renderSideBySide: false,
        ignoreTrimWhitespace: 'yes'
      })
    ).toEqual({
      mode: 'files',
      left: { path: null, name: 'Untitled', content: 'a' },
      right: null,
      pasteLeft: '',
      pasteRight: '',
      pasteLeftFile: null,
      pasteRightFile: null,
      pasteLeftName: 'L',
      pasteRightName: '',
      renderSideBySide: false,
      ignoreTrimWhitespace: false,
      semanticView: undefined
    })
  })

  it('is nothing for what is no object', () => {
    expect([snapshotOf(null), snapshotOf('{}')]).toEqual([null, null])
  })

  it('has no side where one holds neither text nor sheets, or is a list', () => {
    expect(snapshotOf({ left: { name: 'ghost.txt' }, right: [sideAt('a.txt')] })).toMatchObject({
      left: null,
      right: null
    })
    expect(snapshotOf({ left: { kind: 'spreadsheet', sheets: 'none' } })?.['left']).toBeNull()
  })

  it('keeps what a reformatted side held on disk, for the change it is measured against', () => {
    const edited = {
      name: 'a.json',
      path: '/a.json',
      content: '{}',
      edited: true,
      diskContent: '{ }'
    }
    expect(snapshotOf({ left: edited })?.['left']).toEqual(edited)
    expect(snapshotOf({ left: { ...edited, edited: 'yes' } })?.['left']).toEqual({
      name: 'a.json',
      path: '/a.json',
      content: '{}'
    })
  })

  it('reads an empty path as none', () => {
    expect(snapshotOf({ left: { name: 'a', path: '', content: 'x' } })?.['left']).toEqual({
      path: null,
      name: 'a',
      content: 'x'
    })
  })
})

describe('the sealed box the session is stored in', () => {
  it('is a nonce and a ciphertext, and nothing else is one', () => {
    expect(envelopeOf(JSON.stringify({ iv: 'aa', data: 'bb', extra: 1 }))).toEqual({
      iv: 'aa',
      data: 'bb'
    })
    for (const raw of [
      EMPTY_ENVELOPE,
      '',
      null,
      'null',
      JSON.stringify({ iv: 'aa' }),
      JSON.stringify({ iv: 1, data: 2 })
    ]) {
      expect(envelopeOf(raw)).toBeNull()
    }
  })

  it('is written as a bare version where no tab is open, and bound to this store', () => {
    expect([EMPTY_ENVELOPE, SESSION_AAD]).toEqual(['{"version":1}', 'session|v1'])
  })
})

describe('a stored tab, as a live one', () => {
  it('is called by its comparison, with the name a reader typed tidied unless it is a saved one’s', () => {
    const stored = { snapshot: snapshotWith(PAIR), customTitle: 'a.json ↔ b.json', diffSaved: true }
    expect(tabFromStored(stored)).toMatchObject({
      title: 'a.txt ↔ b.txt',
      customTitle: 'ajson bjson',
      diffSaved: true,
      entryId: undefined
    })
    expect(tabFromStored({ ...stored, entryId: 'e1' })).toMatchObject({
      customTitle: 'a.json ↔ b.json',
      entryId: 'e1'
    })
  })
})
