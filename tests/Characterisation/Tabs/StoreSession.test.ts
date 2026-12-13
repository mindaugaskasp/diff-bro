import { beforeEach, describe, expect, it } from 'vitest'
import { type Snapshot, tabLabel } from './rulesSubject'
import { type TabsDesk, deskWith, openDesk } from './storeSubject'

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
const relaunchOf = (desk: TabsDesk): TabsDesk => {
  const next = desk.relaunch()
  next.tabs.init()
  return next
}

let desk = openDesk()
beforeEach(() => {
  desk = openDesk()
})

describe('the open tabs, across a quit', () => {
  it('are not written over a session that has not been read back yet', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'), pair('c.txt', 'd.txt'))
    await desk.tabs.saveSession()
    const sealed = desk.storedSession()
    const next = relaunchOf(desk)
    next.comparison.left = FILE('dropped.txt')
    await next.tabs.saveSession()
    expect(next.storedSession()).toBe(sealed)
    await next.tabs.restoreSession()
    next.comparison.left = FILE('later.txt')
    await next.tabs.saveSession()
    expect(next.storedSession()).not.toBe(sealed)
  })

  it('all come back, with the one that was in front in front', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'), pair('c.txt', 'd.txt'))
    desk.tabs.activate(String(desk.tabs.tabs()[0]?.id))
    await desk.tabs.saveSession()
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(2)
    expect(next.tabs.tabs().map((tab) => tab.title)).toEqual(['a.txt ↔ b.txt', 'c.txt ↔ d.txt'])
    expect([next.tabs.activeTab()?.title, next.comparison.left?.name]).toEqual([
      'a.txt ↔ b.txt',
      'a.txt'
    ])
  })

  it('are kept sealed under a version, never in the clear', async () => {
    desk = deskWith({ mode: 'paste', pasteLeft: 'the-secret-text', pasteRight: '' })
    await desk.tabs.saveSession()
    expect(desk.storedSession()).not.toContain('the-secret-text')
    expect(desk.storedFields()).toEqual(['version', 'iv', 'data'])
    const next = relaunchOf(desk)
    await next.tabs.restoreSession()
    expect([next.comparison.pasteLeft, next.comparison.mode]).toEqual(['the-secret-text', 'paste'])
  })

  it('keep the edits made since the last switch of tab', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.comparison.right = FILE('edited.txt')
    await desk.tabs.saveSession()
    const next = relaunchOf(desk)
    await next.tabs.restoreSession()
    expect(next.comparison.right?.name).toBe('edited.txt')
  })

  it('come back with a typed name, the saved diff a tab is, and its views', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.open(pair('cfg.json', 'cfg2.json'), { diffSaved: true, entryId: 'vault-7' })
    desk.tabs.rename(String(desk.tabs.activeId()), 'prod vs staging')
    desk.comparison.renderSideBySide = false
    await desk.tabs.saveSession()
    const next = relaunchOf(desk)
    await next.tabs.restoreSession()
    const front = next.tabs.activeTab()
    expect([tabLabel(front), front?.entryId, next.comparison.diffSaved]).toEqual([
      'prod vs staging',
      'vault-7',
      true
    ])
    expect(next.comparison.renderSideBySide).toBe(false)
    expect(next.tabs.open(pair('cfg.json', 'cfg2.json'), { entryId: 'vault-7' })).toBe(front?.id)
    expect(next.tabs.tabs()).toHaveLength(2)
  })

  it('are none where nothing was left open', async () => {
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    expect(next.tabs.tabs().map((tab) => tab.title)).toEqual(['Untitled'])
    next.comparison.left = FILE('first.txt')
    next.comparison.right = FILE('second.txt')
    await next.tabs.saveSession()
    expect(next.storedSession()).toContain('"data"')
  })

  it('are forgotten once the last comparison is closed', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    await desk.tabs.saveSession()
    desk.tabs.close(String(desk.tabs.activeId()))
    await desk.tabs.saveSession()
    expect(desk.storedSession()).not.toContain('"data"')
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    expect(next.comparison.left).toBeNull()
  })

  it('are refused where the stored session was tampered with', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    await desk.tabs.saveSession()
    desk.tamperSession()
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    expect(next.comparison.left).toBeNull()
  })

  it('are refused where what is stored was sealed as something else, or holds no session', async () => {
    const session = JSON.stringify({ version: 1, tabs: [] })
    desk.putStoredSession(await desk.sealWith(session, 'saved-diff'))
    await expect(relaunchOf(desk).tabs.restoreSession()).resolves.toBe(0)
    desk.putStoredSession(await desk.sealWith('not a session', 'session'))
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    expect(next.tabs.tabs()).toHaveLength(1)
  })

  it('stay stored where the key of the vault cannot be had', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    await desk.tabs.saveSession()
    const sealed = desk.storedSession()
    const next = relaunchOf(desk)
    next.lockKey()
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    next.comparison.left = FILE('typed-since.txt')
    await next.tabs.saveSession()
    expect(next.storedSession()).toBe(sealed)
  })

  it('are not written at all where nothing can be sealed', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.breakSealing()
    await desk.tabs.saveSession()
    expect(desk.storedSession()).toBeNull()
  })
})

describe('reopening the tabs, switched off', () => {
  it('forgets the session already stored at once', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    await desk.tabs.saveSession()
    expect(desk.storedSession()).toContain('"data"')
    desk.tabs.setRestoreSession(false)
    expect(desk.storedSession()).not.toContain('"data"')
  })

  it('stores nothing while it is off, and opens on an empty comparison', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    await desk.tabs.saveSession()
    const sealed = desk.storedSession()
    desk.tabs.setRestoreSession(false)
    desk.putStoredSession(String(sealed))
    desk.tabs.open(pair('c.txt', 'd.txt'))
    await desk.tabs.saveSession()
    expect(desk.storedSession()).toBe(sealed)
    const next = relaunchOf(desk)
    await expect(next.tabs.restoreSession()).resolves.toBe(0)
    expect(next.comparison.left).toBeNull()
    next.comparison.left = FILE('still-off.txt')
    await next.tabs.saveSession()
    expect(next.storedSession()).toBe(sealed)
  })

  it('stores again once it is switched back on, and keeps what is stored', async () => {
    desk = deskWith(pair('a.txt', 'b.txt'))
    desk.tabs.setRestoreSession(false)
    desk.tabs.setRestoreSession(true)
    await desk.tabs.saveSession()
    const sealed = desk.storedSession()
    desk.tabs.setRestoreSession(true)
    expect(desk.storedSession()).toBe(sealed)
    await expect(relaunchOf(desk).tabs.restoreSession()).resolves.toBe(1)
  })
})

describe('comparisons too large to reopen', () => {
  it('are named once, not each time the tabs are written', async () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    desk.tabs.open(pair('huge.txt', 'huge2.txt'))
    desk.comparison.left = FILE('huge.txt', 'x'.repeat(2_100_000))
    await desk.tabs.saveSession()
    expect(desk.comparison.notice).toMatch(/too large to reopen/)
    expect(desk.tabs.sessionDropped()).toBe(1)
    desk.comparison.notice = ''
    await desk.tabs.saveSession()
    expect(desk.comparison.notice).toBe('')
  })

  it('are no longer counted once they fit again, and that is not said', async () => {
    desk = deskWith(pair('a.txt', 'a2.txt'))
    await desk.tabs.saveSession()
    expect([desk.comparison.notice, desk.tabs.sessionDropped()]).toEqual([null, 0])
    desk.tabs.open(pair('huge.txt', 'huge2.txt'))
    desk.comparison.left = FILE('huge.txt', 'x'.repeat(2_100_000))
    await desk.tabs.saveSession()
    desk.comparison.notice = null
    desk.comparison.left = FILE('small.txt')
    await desk.tabs.saveSession()
    expect([desk.comparison.notice, desk.tabs.sessionDropped()]).toEqual([null, 0])
  })
})
