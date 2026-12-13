import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_TABS, type Snapshot, isBlank, isSnippetTab, stripTabs, tabLabel } from './rulesSubject'
import { type OpenTab, type TabsDesk, deskWith, openDesk } from './storeSubject'

const FILE = (name: string, content = 'x'): { path: string; name: string; content: string } => ({
  path: `/tmp/${name}`,
  name,
  content
})
const pair = (left: string, right: string): Snapshot => ({
  mode: 'files',
  left: FILE(left),
  right: FILE(right)
})
const json = (left: string, right: string): Snapshot => ({
  mode: 'files',
  left: { path: '/tmp/l.json', name: 'l.json', content: left },
  right: { path: '/tmp/r.json', name: 'r.json', content: right }
})
const ids = (desk: TabsDesk): string[] => desk.tabs.tabs().map((tab) => tab.id)
const titles = (desk: TabsDesk): string[] => desk.tabs.tabs().map((tab) => tab.title)
const frontOf = (desk: TabsDesk): OpenTab => {
  const front = desk.tabs.activeTab()
  if (!front) throw new Error('no tab is in front')
  return front
}
const fourSaved = (): TabsDesk => {
  const desk = deskWith()
  for (const name of ['a', 'b', 'c', 'd']) {
    desk.tabs.open(pair(`${name}.txt`, `${name}2.txt`), { diffSaved: true })
  }
  return desk
}
const fillStrip = (desk: TabsDesk, isSaved = true): void => {
  for (let index = 0; index < MAX_TABS; index++) {
    desk.tabs.open(pair(`a${String(index)}.txt`, `b${String(index)}.txt`), { diffSaved: isSaved })
  }
}

let desk = openDesk()
beforeEach(() => {
  desk = openDesk()
})

describe('the first tab', () => {
  it('is whatever is already on screen', () => {
    desk.comparison.left = FILE('a.txt')
    desk.comparison.right = FILE('b.txt')
    desk.tabs.init()
    expect(titles(desk)).toEqual(['a.txt ↔ b.txt'])
    expect(frontOf(desk).id).toBe(desk.tabs.activeId())
    expect(desk.comparison.left.name).toBe('a.txt')
  })

  it('is made once, however often it is asked for', () => {
    desk.tabs.init()
    const [first] = ids(desk)
    desk.tabs.init()
    expect(ids(desk)).toEqual([first])
  })

  it('is what shows the bar, and before it there is no tab in front', () => {
    expect([desk.tabs.isVisible(), desk.tabs.activeTab(), desk.tabs.activeId()]).toEqual([
      false,
      null,
      null
    ])
    desk.tabs.init()
    expect(desk.tabs.isVisible()).toBe(true)
  })

  it('carries what the comparison says of being saved', () => {
    desk.comparison.left = FILE('a.txt')
    desk.comparison.right = FILE('b.txt')
    desk.comparison.markSaved()
    desk.tabs.init()
    expect(frontOf(desk).diffSaved).toBe(true)
  })
})

describe('switching tabs', () => {
  it('shows each tab its own comparison', () => {
    desk = deskWith(pair('a.txt', 'b.txt'), pair('one.json', 'two.json'))
    const [first, second] = ids(desk)
    desk.tabs.activate(String(first))
    expect(desk.comparison.left?.name).toBe('a.txt')
    desk.tabs.activate(String(second))
    expect([desk.comparison.left?.name, desk.comparison.right?.name]).toEqual([
      'one.json',
      'two.json'
    ])
  })

  it('keeps an edit made in the tab that is left', () => {
    desk = deskWith(pair('a.txt', 'b.txt'), pair('one.json', 'two.json'))
    const [first, second] = ids(desk)
    desk.comparison.mode = 'paste'
    desk.comparison.pasteLeft = 'typed here'
    desk.tabs.activate(String(first))
    expect(desk.comparison.pasteLeft).toBe('')
    desk.tabs.activate(String(second))
    expect(desk.comparison.pasteLeft).toBe('typed here')
  })

  it('keeps each tab its own answer to whether it is saved', () => {
    desk = deskWith(pair('scratch.txt', 'scratch2.txt'))
    const scratch = String(desk.tabs.activeId())
    desk.tabs.open(pair('saved.json', 'saved2.json'), { diffSaved: true })
    expect(desk.comparison.diffSaved).toBe(true)
    desk.tabs.activate(scratch)
    expect(desk.comparison.diffSaved).toBe(false)
  })

  it('does nothing for the tab in front, or one that is gone', () => {
    desk = deskWith(pair('one.json', 'two.json'))
    const front = String(desk.tabs.activeId())
    desk.comparison.pasteLeft = 'not yet kept'
    desk.tabs.activate(front)
    desk.tabs.activate('no-such-tab')
    expect([desk.tabs.activeId(), desk.comparison.pasteLeft]).toEqual([front, 'not yet kept'])
    expect(frontOf(desk).snapshot['pasteLeft']).toBeUndefined()
  })

  it('steps through the tabs and wraps at both ends', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'), pair('b.txt', 'b2.txt'), pair('c.txt', 'c2.txt'))
    const [first, second, third] = ids(desk)
    desk.tabs.step(1)
    expect(desk.tabs.activeId()).toBe(first)
    desk.tabs.step(-1)
    expect(desk.tabs.activeId()).toBe(third)
    desk.tabs.step(-1)
    expect(desk.tabs.activeId()).toBe(second)
  })

  it('stays put where there is one tab', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    const only = desk.tabs.activeId()
    desk.comparison.pasteLeft = 'still here'
    desk.tabs.step(1)
    expect([desk.tabs.activeId(), desk.comparison.pasteLeft]).toEqual([only, 'still here'])
  })

  it('keeps how far down the comparison that is left was scrolled', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    const first = desk.tabs.tabs()[0]
    desk.scrollTo(640)
    desk.tabs.open(pair('b.txt', 'b2.txt'))
    expect(first?.scrollTop).toBe(640)
    desk.scrollTo(null)
    desk.tabs.activate(String(first?.id))
    expect(desk.tabs.tabs()[1]?.scrollTop).toBe(0)
  })
})

describe('opening a comparison', () => {
  it('takes a blank tab in front rather than leaving it behind', () => {
    desk.tabs.init()
    const blank = desk.tabs.activeId()
    expect(desk.tabs.open(pair('a.txt', 'b.txt'))).toBe(blank)
    expect(titles(desk)).toEqual(['a.txt ↔ b.txt'])
  })

  it('is a blank one where none is given', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.open(undefined, { reuseBlank: false })
    expect(desk.tabs.tabs()).toHaveLength(2)
    expect(isBlank(desk.tabs.activeTab())).toBe(true)
  })

  it('returns to the blank comparison when a new one is asked for', () => {
    desk.tabs.init()
    desk.tabs.newTab()
    desk.tabs.newTab()
    expect(desk.tabs.tabs()).toHaveLength(1)
    desk.tabs.open(pair('a.json', 'b.json'))
    const blank = desk.tabs.newTab()
    expect(desk.tabs.tabs()).toHaveLength(2)
    expect([desk.tabs.activeId(), isBlank(desk.tabs.activeTab())]).toEqual([blank, true])
    desk.tabs.activate(String(ids(desk)[0]))
    expect(desk.tabs.newTab()).toBe(blank)
    expect(desk.tabs.tabs()).toHaveLength(2)
  })

  it('opens a new tab for pasting, and marks one git asked for', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.newTab({ paste: true, transient: true })
    expect([desk.comparison.mode, frontOf(desk).transient]).toEqual(['paste', true])
    desk.tabs.activate(String(ids(desk)[0]))
    desk.tabs.newTab()
    expect(frontOf(desk).transient).toBe(false)
  })

  it('refuses a new tab past the most there may be', () => {
    desk.tabs.init()
    fillStrip(desk)
    expect(desk.tabs.canAdd()).toBe(false)
    expect(desk.tabs.newTab({ paste: true })).toBeNull()
    expect(desk.tabs.tabs()).toHaveLength(MAX_TABS)
    expect(desk.comparison.mode).toBe('files')
  })

  it('shows a saved diff that is open already rather than opening it twice', () => {
    desk.tabs.init()
    const first = desk.tabs.open(pair('v.json', 'v2.json'), { entryId: 'vault-1' })
    desk.tabs.open(pair('other.json', 'other2.json'))
    expect(desk.tabs.open(pair('v.json', 'v2.json'), { entryId: 'vault-1' })).toBe(first)
    expect(desk.tabs.tabs()).toHaveLength(2)
    expect(desk.tabs.activeId()).toBe(first)
  })

  it('refuses past the most there may be, and says so', () => {
    desk.tabs.init()
    fillStrip(desk)
    const before = ids(desk)
    expect(desk.tabs.open(pair('new.txt', 'new2.txt'))).toBeNull()
    expect(ids(desk)).toEqual(before)
    expect(desk.comparison.notice).toContain('most comparisons')
    expect(desk.comparison.notice).toMatch(/\. Close one first\.$/)
    expect(desk.tabs.pendingEvict()).toBeNull()
  })

  it('gives a new tab the panes in use, where the comparison names none', () => {
    desk.tabs.init()
    desk.comparison.renderSideBySide = false
    desk.comparison.ignoreTrimWhitespace = true
    desk.tabs.open(pair('a.txt', 'b.txt'))
    expect([desk.comparison.renderSideBySide, desk.comparison.ignoreTrimWhitespace]).toEqual([
      false,
      true
    ])
    desk.tabs.open({
      ...pair('c.txt', 'd.txt'),
      renderSideBySide: true,
      ignoreTrimWhitespace: false
    })
    expect([desk.comparison.renderSideBySide, desk.comparison.ignoreTrimWhitespace]).toEqual([
      true,
      false
    ])
  })

  it('folds the comparison on screen into its tab before it asks whether that is blank', () => {
    desk.tabs.init()
    desk.comparison.left = FILE('a.txt')
    desk.comparison.right = FILE('b.txt')
    desk.tabs.open(pair('c.txt', 'd.txt'))
    expect(titles(desk)).toEqual(['a.txt ↔ b.txt', 'c.txt ↔ d.txt'])
  })
})

describe('a comparison git handed over', () => {
  it('is marked on the tab it lands in, and so is one of Open with', () => {
    desk.tabs.markActiveTransient(true)
    desk.tabs.markActiveOpenWith(true)
    desk.tabs.unlinkActiveEntry()
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.markActiveTransient(true)
    desk.tabs.markActiveOpenWith(true)
    expect([frontOf(desk).transient, frontOf(desk).openWith]).toEqual([true, true])
    desk.tabs.markActiveTransient(false)
    desk.tabs.markActiveOpenWith(false)
    expect([frontOf(desk).transient, frontOf(desk).openWith]).toEqual([false, false])
  })

  it('takes over the oldest other tab of git once every tab is in use', () => {
    desk.tabs.init()
    desk.tabs.open(pair('g1.txt', 'g1b.txt'), { transient: true })
    desk.tabs.open(pair('g2.txt', 'g2b.txt'), { transient: true, reuseBlank: false })
    for (let index = 2; index < MAX_TABS; index++) {
      desk.tabs.open(pair(`a${String(index)}.txt`, `b${String(index)}.txt`), { diffSaved: true })
    }
    const [oldest] = ids(desk)
    expect([desk.tabs.canAdd(), desk.tabs.canHost(false), desk.tabs.canHost(true)]).toEqual([
      false,
      false,
      true
    ])
    const landed = desk.tabs.open(pair('g3.txt', 'g3b.txt'), {
      transient: true,
      diffSaved: true,
      entryId: 'vault-3',
      name: 'Third conflict'
    })
    expect(landed).toBe(oldest)
    expect(desk.tabs.tabs()).toHaveLength(MAX_TABS)
    const tab = frontOf(desk)
    expect([tab.title, tab.transient, tab.diffSaved, tab.entryId, tab.customTitle]).toEqual([
      'g3.txt ↔ g3b.txt',
      true,
      true,
      'vault-3',
      'Third conflict'
    ])
    expect(desk.comparison.diffSaved).toBe(true)
  })

  it('has no tab to take while one is free, and none where no other came from git', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    expect([desk.tabs.canHost(false), desk.tabs.canHost(true)]).toEqual([true, true])
    desk.tabs.open(pair('g.txt', 'g2.txt'), { transient: true })
    expect(desk.tabs.tabs()).toHaveLength(2)
    desk = openDesk()
    desk.tabs.init()
    fillStrip(desk)
    expect(desk.tabs.canHost(true)).toBe(false)
    expect(desk.tabs.open(pair('g.txt', 'g2.txt'), { transient: true })).toBeNull()
  })
})

describe('closing a tab', () => {
  it('moves to the tab on the right, then falls back to the left', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'), pair('b.txt', 'b2.txt'), pair('c.txt', 'c2.txt'))
    const [first, second, third] = ids(desk)
    desk.tabs.activate(String(second))
    desk.tabs.close(String(second))
    expect([desk.tabs.activeId(), desk.comparison.left?.name]).toEqual([third, 'c.txt'])
    desk.tabs.close(String(third))
    expect([desk.tabs.activeId(), desk.comparison.left?.name]).toEqual([first, 'a.txt'])
  })

  it('leaves the tab in front alone when another closes, and keeps its edits', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'), pair('b.txt', 'b2.txt'))
    const [first, second] = ids(desk)
    desk.comparison.right = FILE('edited.txt')
    desk.tabs.close(String(first))
    desk.tabs.close('no-such-tab')
    expect(ids(desk)).toEqual([second])
    expect(desk.tabs.activeId()).toBe(second)
    expect(frontOf(desk).title).toBe('b.txt ↔ edited.txt')
  })

  it('empties the last tab rather than leaving none', () => {
    desk.tabs.init()
    desk.comparison.renderSideBySide = false
    desk.tabs.open(pair('a.txt', 'b.txt'), { diffSaved: true, entryId: 'vault-1', name: 'Named' })
    const tab = frontOf(desk)
    Object.assign(tab, { sample: true, untitled: true })
    desk.tabs.close(String(desk.tabs.activeId()))
    expect(desk.tabs.tabs()).toHaveLength(1)
    expect([
      tab.title,
      tab.customTitle,
      tab.entryId,
      tab.diffSaved,
      tab.sample,
      tab.untitled
    ]).toEqual(['Untitled', '', null, false, false, false])
    expect([desk.comparison.left, desk.comparison.right, desk.comparison.diffSaved]).toEqual([
      null,
      null,
      false
    ])
    expect(desk.comparison.renderSideBySide).toBe(false)
  })

  it('does not bring a closed tab back into its neighbour', () => {
    desk = deskWith(pair('keep.txt', 'keep2.txt'))
    const keep = desk.tabs.activeId()
    desk.tabs.open(pair('drop.txt', 'drop2.txt'))
    desk.tabs.close(String(desk.tabs.activeId()))
    expect([desk.tabs.activeId(), desk.comparison.left?.name]).toEqual([keep, 'keep.txt'])
    expect(frontOf(desk).title).toBe('keep.txt ↔ keep2.txt')
  })
})

describe('what a tab is called', () => {
  it('follows the comparison on screen without waiting for a switch', () => {
    desk.tabs.syncActiveTitle()
    desk.tabs.init()
    expect(frontOf(desk).title).toBe('Untitled')
    desk.comparison.left = FILE('picked.json')
    desk.tabs.syncActiveTitle()
    expect(frontOf(desk).title).toBe('picked.json')
  })

  it('keeps a typed name while the one it makes itself follows the files', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.rename(String(desk.tabs.activeId()), 'prod vs staging')
    desk.comparison.left = FILE('other.json')
    desk.tabs.syncActiveTitle()
    expect([tabLabel(desk.tabs.activeTab()), frontOf(desk).title]).toEqual([
      'prod vs staging',
      'other.json ↔ b.txt'
    ])
  })

  it('is its own again once the typed name is cleared', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.rename(String(desk.tabs.activeId()), 'temporary')
    desk.tabs.rename(String(desk.tabs.activeId()), '   ')
    expect(tabLabel(desk.tabs.activeTab())).toBe('a.txt ↔ b.txt')
  })

  it('is kept through a switch away and back, and is that one tab’s alone', () => {
    desk = deskWith(pair('a.txt', 'b.txt'), pair('c.txt', 'd.txt'))
    const [first, second] = ids(desk)
    desk.tabs.rename(String(first), 'the important one')
    desk.tabs.rename('no-such-tab', 'nowhere')
    expect(tabLabel(desk.tabs.activeTab())).toBe('c.txt ↔ d.txt')
    desk.tabs.activate(String(first))
    desk.tabs.activate(String(second))
    desk.tabs.activate(String(first))
    expect(tabLabel(desk.tabs.activeTab())).toBe('the important one')
    expect(desk.renames).toEqual([])
  })
})

describe('a tab holding a saved diff', () => {
  it('opens under the name the diff was saved with, as it was written', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    const name = 'Release 2.0 (payments) ↔ app.config.json and everything downstream of it'
    desk.tabs.open(pair('cfg.json', 'cfg2.json'), { diffSaved: true, entryId: 'vault-1', name })
    expect(tabLabel(desk.tabs.activeTab())).toBe(name)
  })

  it('renames the saved diff when the tab is renamed, and not when the name is cleared', () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.open(pair('c.txt', 'd.txt'), { diffSaved: true, entryId: 'vault-1', name: 'First' })
    const id = String(desk.tabs.activeId())
    desk.tabs.rename(id, 'Renamed in the tab')
    desk.tabs.rename(id, '')
    expect(desk.renames).toEqual([['vault-1', 'Renamed in the tab']])
  })

  it('is no longer that diff once the comparison is cleared, so the diff opens again', () => {
    desk = deskWith()
    desk.tabs.open(pair('saved.json', 'saved2.json'), { diffSaved: true, entryId: 'vault-1' })
    desk.comparison.clear()
    expect(frontOf(desk).entryId).toBeNull()
    desk.tabs.open(pair('saved.json', 'saved2.json'), { diffSaved: true, entryId: 'vault-1' })
    expect([desk.comparison.left?.name, frontOf(desk).entryId]).toEqual(['saved.json', 'vault-1'])
  })

  it('is no longer that diff once another comparison is dropped in its place', async () => {
    desk = deskWith()
    desk.tabs.open(pair('saved.json', 'saved2.json'), { diffSaved: true, entryId: 'vault-1' })
    desk.comparison.pendingReplace = ['/tmp/new-a.txt', '/tmp/new-b.txt']
    await desk.comparison.confirmReplace()
    expect([desk.comparison.left?.name, frontOf(desk).entryId]).toEqual(['new-a.txt', null])
  })

  it('is unsaved again once its diff is deleted, on that tab alone', () => {
    desk.tabs.init()
    desk.tabs.open(pair('a.txt', 'b.txt'), { diffSaved: true, entryId: 'keep-1' })
    desk.tabs.open(pair('c.txt', 'd.txt'), { diffSaved: true, entryId: 'gone-1' })
    desk.tabs.open(pair('e.txt', 'f.txt'), { diffSaved: true, entryId: 'gone-2' })
    desk.tabs.forgetEntry('gone-1')
    const links = (): unknown[] => desk.tabs.tabs().map((tab) => [tab.entryId, tab.diffSaved])
    expect(links()).toEqual([
      ['keep-1', true],
      [null, false],
      ['gone-2', true]
    ])
    expect(desk.comparison.diffSaved).toBe(true)
    desk.tabs.forgetEntry('gone-2')
    expect(links()[2]).toEqual([null, false])
    expect(desk.comparison.diffSaved).toBe(false)
    expect(desk.tabs.isUnsaved(frontOf(desk))).toBe(true)
  })
})

describe('whether a tab holds unsaved work', () => {
  it('is asked of the comparison on screen for the tab in front', () => {
    desk.tabs.init()
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(false)
    desk.comparison.left = FILE('a.txt')
    desk.comparison.right = FILE('b.txt')
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(true)
    desk.comparison.mode = 'paste'
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(true)
    desk.comparison.markSaved()
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(false)
    desk.comparison.swap()
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(true)
  })

  it('is asked of what the tab holds for one behind', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    const [behind] = desk.tabs.tabs()
    desk.tabs.open(pair('b.txt', 'b2.txt'), { diffSaved: true })
    expect([desk.tabs.isUnsaved(behind), desk.tabs.isUnsaved(desk.tabs.activeTab())]).toEqual([
      true,
      false
    ])
    desk.tabs.newTab()
    expect(desk.tabs.isUnsaved(desk.tabs.tabs()[1])).toBe(false)
    desk.tabs.activate(String(behind?.id))
    expect(desk.tabs.isUnsaved(desk.tabs.tabs()[2])).toBe(false)
  })

  it('is never so for no tab, or the sample of the tour', () => {
    desk = deskWith(pair('v1.json', 'v2.json'))
    Object.assign(frontOf(desk), { sample: true })
    expect([
      desk.tabs.isUnsaved(desk.tabs.activeTab()),
      desk.tabs.isUnsaved(null),
      desk.tabs.isUnsaved(undefined)
    ]).toEqual([false, false, false])
  })
})

describe('asking to close', () => {
  it('asks before the work in the tab on screen is lost', () => {
    desk = deskWith(pair('keep.txt', 'keep2.txt'))
    desk.tabs.newTab()
    desk.comparison.left = FILE('precious.txt')
    desk.comparison.right = FILE('precious2.txt')
    desk.tabs.requestActiveClose()
    expect(desk.tabs.pendingClose()).toEqual([desk.tabs.activeId()])
    expect(desk.tabs.tabs()).toHaveLength(2)
  })

  it('closes a saved or empty tab, and the sample of the tour, without asking', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'), pair('v1.json', 'v2.json'))
    Object.assign(frontOf(desk), { sample: true })
    desk.tabs.requestClose(String(desk.tabs.activeId()))
    desk.tabs.newTab()
    desk.tabs.requestActiveClose()
    expect(desk.tabs.pendingClose()).toBeNull()
    expect(titles(desk)).toEqual(['a.txt ↔ a2.txt'])
  })

  it('asks of a tab behind from what it holds, and ignores one that is gone', () => {
    openDesk().tabs.requestActiveClose()
    desk = deskWith(pair('a.txt', 'a2.txt'))
    const [first] = ids(desk)
    desk.tabs.open(pair('b.txt', 'b2.txt'), { diffSaved: true })
    desk.tabs.requestClose('tab-gone')
    expect(desk.tabs.pendingClose()).toBeNull()
    desk.tabs.requestCloseMany([String(first), 'tab-gone'])
    expect(desk.tabs.pendingClose()).toEqual([first])
    expect(desk.tabs.tabs()).toHaveLength(2)
  })
})

describe('closing several tabs at once', () => {
  it('closes to the right of the tab the menu was opened on, or to its left', () => {
    desk = fourSaved()
    desk.tabs.requestMenuAction(String(ids(desk)[1]), 'close-right')
    expect(titles(desk)).toEqual(['a.txt ↔ a2.txt', 'b.txt ↔ b2.txt'])
    expect(desk.tabs.activeId()).toBe(ids(desk)[1])
    desk = fourSaved()
    desk.tabs.requestMenuAction(String(ids(desk)[2]), 'close-left')
    expect(titles(desk)).toEqual(['c.txt ↔ c2.txt', 'd.txt ↔ d2.txt'])
    expect([desk.tabs.activeId(), desk.comparison.left?.name]).toEqual([ids(desk)[1], 'd.txt'])
  })

  it('closes every other tab, and shows the one that stays', () => {
    desk = fourSaved()
    const anchor = String(ids(desk)[1])
    desk.tabs.requestMenuAction(anchor, 'close-others')
    expect(ids(desk)).toEqual([anchor])
    expect([desk.tabs.activeId(), desk.comparison.left?.name]).toEqual([anchor, 'b.txt'])
  })

  it('leaves one blank comparison where all close', () => {
    desk = fourSaved()
    const front = desk.tabs.activeId()
    desk.tabs.requestMenuAction(String(ids(desk)[0]), 'close-all')
    expect(ids(desk)).toEqual([front])
    expect([desk.tabs.isVisible(), desk.comparison.left, desk.comparison.right]).toEqual([
      true,
      null,
      null
    ])
  })

  it('keeps the edits of the tab in front when it is not among those closing', () => {
    desk = fourSaved()
    desk.comparison.pasteLeftName = 'renamed side'
    desk.tabs.closeMany([String(ids(desk)[0]), String(ids(desk)[1])])
    expect(frontOf(desk).snapshot['pasteLeftName']).toBe('renamed side')
    expect(titles(desk)).toEqual(['c.txt ↔ c2.txt', 'd.txt ↔ d2.txt'])
  })

  it('asks once for the whole set, and closes it once that is confirmed', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    desk.tabs.open(pair('saved.txt', 'saved2.txt'), { diffSaved: true })
    desk.tabs.open(pair('dirty1.txt', 'x.txt'))
    desk.tabs.open(pair('dirty2.txt', 'y.txt'))
    const [, anchor, third, fourth] = ids(desk)
    desk.tabs.requestMenuAction(String(anchor), 'close-right')
    expect(desk.tabs.pendingClose()).toEqual([third, fourth])
    expect(desk.tabs.tabs()).toHaveLength(4)
    desk.tabs.confirmClose()
    desk.tabs.confirmClose()
    expect(desk.tabs.pendingClose()).toBeNull()
    expect(titles(desk)).toEqual(['a.txt ↔ a2.txt', 'saved.txt ↔ saved2.txt'])
  })

  it('keeps every tab when the question is declined', () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    desk.tabs.open(pair('dirty.txt', 'x.txt'))
    desk.tabs.requestMenuAction(String(ids(desk)[0]), 'close-all')
    expect(desk.tabs.pendingClose()).toHaveLength(2)
    desk.tabs.cancelClose()
    expect([desk.tabs.pendingClose(), desk.tabs.tabs().length]).toEqual([null, 2])
  })

  it('does nothing where the menu would close nothing', () => {
    desk = fourSaved()
    desk.tabs.requestMenuAction(String(ids(desk)[0]), 'close-left')
    expect([desk.tabs.tabs().length, desk.tabs.pendingClose()]).toEqual([4, null])
  })
})

describe('the structure view belongs to its comparison', () => {
  it('stays with the tab it was set in', () => {
    desk.tabs.init()
    desk.tabs.open(json('{"a":1}', '{"a":2}'))
    const first = String(desk.tabs.activeId())
    desk.comparison.semanticView = true
    desk.tabs.open(json('{"b":1}', '{"b":2}'))
    expect(desk.comparison.semanticView).toBe(false)
    desk.tabs.activate(first)
    expect(desk.comparison.semanticView).toBe(true)
  })

  it('opens two Mermaid sources as a diagram in a fresh tab', () => {
    desk.tabs.init()
    desk.tabs.open(json('{"a":1}', '{"a":2}'))
    desk.tabs.open({
      mode: 'files',
      left: { path: '/tmp/a.mmd', name: 'a.mmd', content: 'flowchart TD\n  A --> B' },
      right: { path: '/tmp/b.mmd', name: 'b.mmd', content: 'flowchart TD\n  A --> C' }
    })
    expect([desk.comparison.semanticView, desk.comparison.comparableKind()]).toEqual([
      true,
      'diagram'
    ])
  })
})

describe('making room once every tab is in use', () => {
  it('closes the oldest tab and opens the new one, where that is switched on', () => {
    desk.tabs.init()
    desk.setAutoCloseOldest(true)
    fillStrip(desk)
    const [oldest] = ids(desk)
    const opened = desk.tabs.open(pair('new-a.txt', 'new-b.txt'))
    expect(desk.tabs.tabs()).toHaveLength(MAX_TABS)
    expect([ids(desk).includes(String(oldest)), desk.tabs.activeId()]).toEqual([false, opened])
    expect(desk.comparison.notice).toBeNull()
  })

  it('never closes the tab in front', () => {
    desk.tabs.init()
    desk.setAutoCloseOldest(true)
    fillStrip(desk)
    const [watching, next] = ids(desk)
    desk.tabs.activate(String(watching))
    desk.tabs.open(pair('new-a.txt', 'new-b.txt'))
    expect([ids(desk).includes(String(watching)), ids(desk).includes(String(next))]).toEqual([
      true,
      false
    ])
  })

  it('asks first where the oldest holds unsaved work, and opens nothing yet', () => {
    desk.tabs.init()
    desk.setAutoCloseOldest(true)
    fillStrip(desk, false)
    const before = ids(desk)
    expect(desk.tabs.open(pair('new-a.txt', 'new-b.txt'))).toBeNull()
    expect(desk.tabs.pendingEvict()?.id).toBe(before[0])
    expect(ids(desk)).toEqual(before)
    expect(desk.comparison.notice).toBeNull()
  })

  it('closes it and opens what was waiting once that is confirmed, and only once', () => {
    desk.tabs.init()
    desk.setAutoCloseOldest(true)
    fillStrip(desk, false)
    const [oldest] = ids(desk)
    desk.tabs.open(pair('new-a.txt', 'new-b.txt'), { name: 'Waiting' })
    desk.tabs.confirmEvict()
    desk.tabs.confirmEvict()
    expect(desk.tabs.pendingEvict()).toBeNull()
    expect(desk.tabs.tabs()).toHaveLength(MAX_TABS)
    expect(ids(desk).includes(String(oldest))).toBe(false)
    expect(titles(desk).filter((title) => title === 'new-a.txt ↔ new-b.txt')).toHaveLength(1)
    expect(tabLabel(desk.tabs.activeTab())).toBe('Waiting')
  })

  it('leaves the tab and opens nothing once that is declined, and says why', () => {
    desk.tabs.init()
    desk.setAutoCloseOldest(true)
    fillStrip(desk, false)
    const before = ids(desk)
    desk.tabs.open(pair('new-a.txt', 'new-b.txt'))
    desk.tabs.cancelEvict()
    expect([desk.tabs.pendingEvict(), ids(desk)]).toEqual([null, before])
    expect(desk.comparison.notice).toMatch(/most comparisons.*\. Close one first\.$/)
  })
})

describe('a snippet in a tab', () => {
  it('takes the start surface rather than a tab beside it', () => {
    desk = deskWith()
    desk.tabs.openSnippet({ id: 's1' }, 'Notes')
    expect(desk.tabs.tabs()).toHaveLength(1)
    expect([isSnippetTab(desk.tabs.activeTab()), frontOf(desk).title]).toEqual([true, 'Notes'])
  })

  it('opens beside a comparison and leaves it as it was, and is shown rather than opened twice', () => {
    desk = deskWith(pair('a', 'b'))
    const first = desk.tabs.openSnippet({ id: 's1' }, 'Notes')
    desk.tabs.activate(String(ids(desk)[0]))
    expect(desk.comparison.left?.name).toBe('a')
    expect(desk.tabs.openSnippet({ id: 's1' }, 'Notes')).toBe(first)
    expect([desk.tabs.tabs().length, desk.tabs.activeId()]).toEqual([2, first])
  })

  it('never takes over a comparison begun on the start surface', () => {
    desk = deskWith()
    desk.comparison.left = FILE('a')
    desk.comparison.right = FILE('b')
    desk.tabs.openSnippet({ id: 's1' })
    expect(desk.tabs.tabs()).toHaveLength(2)
    desk.tabs.activate(String(ids(desk)[0]))
    expect(desk.comparison.left.name).toBe('a')
  })

  it('is refused once every tab is in use, and says so', () => {
    desk = deskWith()
    fillStrip(desk)
    const before = ids(desk)
    expect(desk.tabs.openSnippet({ id: 's1' })).toBeNull()
    expect(ids(desk)).toEqual(before)
    expect(desk.comparison.notice).toMatch(/most comparisons.*\. Close one first\.$/)
  })

  it('is asked about before it closes with unsaved changes', () => {
    desk = deskWith(pair('a', 'b'))
    const id = String(desk.tabs.openSnippet({ id: null }))
    desk.tabs.setSnippetMeta(id, { dirty: true })
    expect(desk.tabs.isUnsaved(desk.tabs.activeTab())).toBe(true)
    desk.tabs.requestClose(id)
    expect(desk.tabs.pendingClose()).toEqual([id])
    desk.tabs.setSnippetMeta(id, { dirty: false })
    desk.tabs.cancelClose()
    desk.tabs.requestClose(id)
    expect(ids(desk).includes(id)).toBe(false)
  })

  it('keeps the name and the id it is given, whatever the comparison beneath does', () => {
    desk = deskWith()
    const id = String(desk.tabs.openSnippet({ id: null }))
    desk.tabs.setSnippetMeta(id, { title: 'Draft' })
    desk.tabs.setSnippetMeta(id, { snippetId: 's9' })
    desk.tabs.setSnippetMeta(id, {})
    desk.tabs.syncActiveTitle()
    const tab = frontOf(desk)
    expect([tab.title, tab.snippet?.id, tab.dirty]).toEqual(['Draft', 's9', false])
    desk.scrollTo(900)
    desk.tabs.newUntitledTab()
    expect(tab.scrollTop).toBeUndefined()
  })

  it('leaves a comparison tab as it was when told of a snippet', () => {
    desk = deskWith(pair('a', 'b'))
    desk.tabs.setSnippetMeta(String(desk.tabs.activeId()), { title: 'Draft', dirty: true })
    desk.tabs.setSnippetMeta('no-such-tab', { title: 'Draft' })
    expect([frontOf(desk).title, frontOf(desk).dirty]).toEqual(['a ↔ b', undefined])
  })

  it('gives way to the start surface when it is the only tab and closes', () => {
    desk = deskWith()
    const id = String(desk.tabs.openSnippet({ id: 's1' }))
    desk.tabs.requestClose(id)
    expect(desk.tabs.tabs()).toHaveLength(1)
    expect([
      isSnippetTab(desk.tabs.activeTab()),
      isBlank(desk.tabs.activeTab()),
      desk.tabs.activeId() === id
    ]).toEqual([false, true, false])
  })

  it('hands a file picked while it is in front to a comparison tab', () => {
    desk = deskWith()
    desk.tabs.openSnippet({ id: 's1' })
    desk.comparison.receive('left', FILE('a'))
    expect(isSnippetTab(desk.tabs.activeTab())).toBe(false)
    expect(desk.tabs.tabs().some((tab) => isSnippetTab(tab))).toBe(true)
    expect(desk.comparison.left?.name).toBe('a')
    desk.comparison.receive('right', FILE('b'))
    expect(desk.tabs.tabs()).toHaveLength(2)
  })
})

describe('the start surface', () => {
  it('is one blank comparison, returned to rather than made again', () => {
    desk = deskWith(pair('a', 'b'))
    desk.tabs.showStart()
    const blank = desk.tabs.activeId()
    expect(isBlank(desk.tabs.activeTab())).toBe(true)
    desk.tabs.activate(String(ids(desk)[0]))
    desk.tabs.showStart()
    expect([desk.tabs.activeId(), desk.tabs.tabs().length]).toEqual([blank, 2])
    expect(stripTabs(desk.tabs.tabs())).toHaveLength(1)
  })

  it('is left for a new Untitled tab each time + is pressed, up to the most there may be', () => {
    desk = deskWith(pair('a', 'b'))
    const first = desk.tabs.newUntitledTab()
    const second = desk.tabs.newUntitledTab()
    expect(first).not.toBe(second)
    expect(desk.tabs.activeId()).toBe(second)
    expect(stripTabs(desk.tabs.tabs()).map((tab) => tabLabel(tab))).toEqual([
      'a ↔ b',
      'Untitled',
      'Untitled'
    ])
    for (let index = 0; index < MAX_TABS; index++) desk.tabs.newUntitledTab()
    expect(desk.tabs.tabs()).toHaveLength(MAX_TABS)
    expect(desk.tabs.newUntitledTab()).toBeNull()
    expect(frontOf(desk).untitled).toBe(true)
  })

  it('is what is left once the last Untitled tab closes', () => {
    desk = deskWith(pair('a', 'b'))
    const untitled = String(desk.tabs.newUntitledTab())
    desk.tabs.close(String(ids(desk)[0]))
    desk.tabs.close(untitled)
    expect(desk.tabs.tabs()).toHaveLength(1)
    expect(stripTabs(desk.tabs.tabs())).toHaveLength(0)
  })
})
