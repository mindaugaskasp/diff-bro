import { afterEach, describe, expect, it } from 'vitest'
import {
  type MenuItem,
  TAB_MENU_ACTIONS,
  type TabContent,
  fillTabContent,
  hasTabWriter,
  nextEnabledIndex,
  registerTabContent,
  tabContent,
  tabMenuItems,
  tabSnippetSource,
  tabsClosedBy,
  unregisterTabContent
} from './rulesSubject'

const stripOf = (count: number): { id: string }[] =>
  Array.from({ length: count }, (_unused, place) => ({ id: `t${place.toString()}` }))

const actionsOf = (items: readonly MenuItem[]): (string | undefined)[] =>
  items.filter((entry) => entry.isSeparator !== true).map((entry) => entry.action)

const enabledOf = (items: readonly MenuItem[]): (string | undefined)[] =>
  items.filter((entry) => entry.isEnabled === true).map((entry) => entry.action)

const closedIds = (count: number, anchor: string, action: string): string[] =>
  tabsClosedBy(stripOf(count), anchor, action).map((tab) => tab.id)

describe('the menu of a tab', () => {
  it('offers the same five actions in the same order, whichever tab it is of', () => {
    expect(TAB_MENU_ACTIONS).toEqual([
      'close',
      'close-others',
      'close-left',
      'close-right',
      'close-all'
    ])
    for (const anchor of ['t0', 't2', 't4']) {
      expect(actionsOf(tabMenuItems(stripOf(5), anchor))).toEqual(TAB_MENU_ACTIONS)
    }
  })

  it('names each action, with a rule before the last', () => {
    expect(tabMenuItems(stripOf(3), 't1')).toEqual([
      { action: 'close', label: 'Close', isEnabled: true },
      { action: 'close-others', label: 'Close Others', isEnabled: true },
      { action: 'close-left', label: 'Close to the Left', isEnabled: true },
      { action: 'close-right', label: 'Close to the Right', isEnabled: true },
      { isSeparator: true },
      { action: 'close-all', label: 'Close All', isEnabled: true }
    ])
  })

  it('keeps an action that would close nothing in its place, turned off', () => {
    expect(enabledOf(tabMenuItems(stripOf(1), 't0'))).toEqual(['close', 'close-all'])
    expect(enabledOf(tabMenuItems(stripOf(3), 't0'))).toEqual([
      'close',
      'close-others',
      'close-right',
      'close-all'
    ])
    expect(enabledOf(tabMenuItems(stripOf(3), 't2'))).toEqual([
      'close',
      'close-others',
      'close-left',
      'close-all'
    ])
  })

  it('is empty for a tab that is not in the strip, or no strip', () => {
    expect([tabMenuItems(stripOf(3), 'nope'), tabMenuItems(null, 't0')]).toEqual([[], []])
  })
})

describe('the tabs an action closes', () => {
  it('are exactly the ones it names, in the strip’s order', () => {
    expect(closedIds(5, 't2', 'close')).toEqual(['t2'])
    expect(closedIds(5, 't2', 'close-others')).toEqual(['t0', 't1', 't3', 't4'])
    expect(closedIds(5, 't2', 'close-left')).toEqual(['t0', 't1'])
    expect(closedIds(5, 't2', 'close-right')).toEqual(['t3', 't4'])
    expect(closedIds(5, 't2', 'close-all')).toEqual(['t0', 't1', 't2', 't3', 't4'])
  })

  it('are none where the action has nothing to take', () => {
    expect([
      closedIds(5, 't0', 'close-left'),
      closedIds(5, 't4', 'close-right'),
      closedIds(1, 't0', 'close-others')
    ]).toEqual([[], [], []])
  })

  it('are none for an action that is not one, a tab that is not there, or no strip', () => {
    expect(closedIds(5, 't2', 'close-everything-twice')).toEqual([])
    expect(closedIds(5, 'nope', 'close-all')).toEqual([])
    expect(tabsClosedBy(null, 't0', 'close')).toEqual([])
  })
})

const ITEMS: MenuItem[] = [
  { action: 'close', isEnabled: true },
  { action: 'close-others', isEnabled: false },
  { action: 'close-left', isEnabled: true },
  { isSeparator: true },
  { action: 'close-all', isEnabled: true }
]

describe('the item the arrow keys land on', () => {
  it('is the next that can be chosen, either way, past rules and what is turned off', () => {
    expect([nextEnabledIndex(ITEMS, 0, 1), nextEnabledIndex(ITEMS, 2, 1)]).toEqual([2, 4])
    expect([nextEnabledIndex(ITEMS, 4, -1), nextEnabledIndex(ITEMS, 2, -1)]).toEqual([2, 0])
  })

  it('goes round at both ends, and is the first from nowhere', () => {
    expect([nextEnabledIndex(ITEMS, 4, 1), nextEnabledIndex(ITEMS, 0, -1)]).toEqual([0, 4])
    expect(nextEnabledIndex(ITEMS, -1, 1)).toBe(0)
  })

  it('is the one it is on where that is the only one, and none where nothing can be chosen', () => {
    expect(
      nextEnabledIndex([{ action: 'close', isEnabled: true }, { isSeparator: true }], 0, 1)
    ).toBe(0)
    const dead = [{ isSeparator: true }, { action: 'x', isEnabled: false }]
    expect([
      nextEnabledIndex(dead, -1, 1),
      nextEnabledIndex([], 0, 1),
      nextEnabledIndex(null, 0, 1)
    ]).toEqual([-1, -1, -1])
  })
})

const shown =
  (content: string, isSecret = false): (() => TabContent) =>
  () => ({ name: 'Note', content, language: 'auto', isSecret, snippetId: 's1' })

describe('what a mounted tab says it holds', () => {
  afterEach(() => {
    unregisterTabContent('t1')
  })

  it('is read by its id, as it is now, and is nothing once the tab is gone', () => {
    const held = { content: 'hello' }
    registerTabContent('t1', () => shown(held.content)())
    held.content = 'edited'
    expect(tabContent('t1')).toEqual({
      name: 'Note',
      content: 'edited',
      language: 'auto',
      isSecret: false,
      snippetId: 's1'
    })
    unregisterTabContent('t1')
    expect([tabContent('t1'), tabContent('nope')]).toEqual([null, null])
  })

  it('is a side of a comparison, unless it is hidden or gone', () => {
    registerTabContent('t1', shown('hello'))
    expect(tabSnippetSource('t1')).toEqual({
      path: null,
      name: 'Note',
      content: 'hello',
      snippetId: 's1'
    })
    registerTabContent('t1', shown('sk-live', true))
    expect([tabSnippetSource('t1'), tabSnippetSource('nope')]).toEqual([null, null])
  })

  it('is replaced by text where the tab takes text, and left alone where it does not', () => {
    const written: string[] = []
    registerTabContent('t1', shown(''), (text) => written.push(text))
    expect(hasTabWriter('t1')).toBe(true)
    fillTabContent('t1', 'filled')
    fillTabContent('nope', 'lost')
    expect(written).toEqual(['filled'])
    registerTabContent('t1', shown(''))
    expect([hasTabWriter('t1'), hasTabWriter('nope')]).toEqual([false, false])
    fillTabContent('t1', 'ignored')
    expect(written).toEqual(['filled'])
  })
})
