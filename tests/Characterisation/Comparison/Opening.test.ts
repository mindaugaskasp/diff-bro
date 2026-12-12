import { describe, expect, it } from 'vitest'
import { type Served, openPaste, openPrompt, openRoute } from './openingSubject'

const fileAt = (name: string, content: unknown = `content of ${name}`): Served => ({
  path: `/tmp/${name}`,
  name,
  content
})

const BOOK: Served = { path: '/tmp/b.xlsx', name: 'b.xlsx', kind: 'spreadsheet' }

describe('pasting to compare', () => {
  it('asks before it reads the clipboard, and reads nothing until the answer', async () => {
    const { paste, clipboard } = openPaste({ text: 'pasted' })
    await paste.request()
    expect([paste.prompt, clipboard.reads]).toEqual(['enter', 0])
    await paste.request()
    expect(paste.prompt).toBe('enter')
  })

  it('fills the left input, then the right, on an empty window', async () => {
    const { paste, store, clipboard } = openPaste({ text: 'first' })
    await paste.request()
    await paste.confirmEnter()
    expect([store.mode, store.pasteLeft, store.pasteRight, paste.prompt]).toEqual([
      'paste',
      'first',
      '',
      null
    ])
    clipboard.text = 'second'
    await paste.request()
    await paste.confirmEnter()
    expect([store.pasteLeft, store.pasteRight, paste.prompt]).toEqual(['first', 'second', null])
  })

  it('counts an input that holds a dropped file as full', async () => {
    const { paste, store } = openPaste({ text: 'typed' })
    store.mode = 'paste'
    store.pasteLeftFile = { name: 'p.txt', content: 'P', path: null }
    await paste.request()
    await paste.confirmEnter()
    expect([store.pasteLeft, store.pasteRight]).toEqual(['', 'typed'])
  })

  it('asks before replacing the left input where both are full, and keeps the right', async () => {
    const { paste, store } = openPaste({ text: 'third' })
    store.mode = 'paste'
    store.pasteLeft = 'first'
    store.pasteRight = 'second'
    await paste.request()
    await paste.confirmEnter()
    expect([paste.prompt, paste.pendingText, store.pasteLeft]).toEqual([
      'overwrite',
      'third',
      'first'
    ])
    paste.confirmOverwrite()
    expect([store.pasteLeft, store.pasteRight, paste.prompt, paste.pendingText]).toEqual([
      'third',
      'second',
      null,
      ''
    ])
  })

  it('goes into the empty side of a loaded comparison, as a side with no path, as unsaved work', async () => {
    const { paste, store } = openPaste({ text: 'pasted' })
    store.receive('left', fileAt('a.txt'))
    store.markSaved()
    await paste.request()
    await paste.confirmEnter()
    expect(store.right).toEqual({ path: null, name: 'Right (pasted)', content: 'pasted' })
    expect([store.mode, store.isReady(), store.diffSaved, paste.prompt]).toEqual([
      'files',
      true,
      false,
      null
    ])
    const other = openPaste({ text: 'pasted' })
    other.store.receive('right', fileAt('b.txt'))
    await other.paste.request()
    await other.paste.confirmEnter()
    expect(other.store.left).toEqual({ path: null, name: 'Left (pasted)', content: 'pasted' })
  })

  it('asks before replacing the left side of a complete comparison', async () => {
    const { paste, store } = openPaste({ text: 'pasted' })
    store.receive('left', fileAt('a.txt'))
    store.receive('right', fileAt('b.txt'))
    store.markSaved()
    await paste.request()
    await paste.confirmEnter()
    expect([paste.prompt, store.left?.name]).toEqual(['overwrite', 'a.txt'])
    paste.confirmOverwrite()
    expect(store.left).toEqual({ path: null, name: 'Left (pasted)', content: 'pasted' })
    expect([store.right?.name, store.diffSaved, paste.prompt]).toEqual(['b.txt', false, null])
  })

  it('does nothing where the answer is no', async () => {
    const { paste, store } = openPaste({ text: 'third' })
    store.mode = 'paste'
    store.pasteLeft = 'first'
    store.pasteRight = 'second'
    await paste.request()
    await paste.confirmEnter()
    paste.cancel()
    expect([paste.prompt, paste.pendingText, store.pasteLeft]).toEqual([null, '', 'first'])
  })

  it('says so for an empty clipboard, and takes the prompt down', async () => {
    for (const text of ['', '  \n', null]) {
      const { paste, store } = openPaste({ text })
      await paste.request()
      await paste.confirmEnter()
      expect([paste.prompt, store.notice, store.mode]).toEqual([
        null,
        'The clipboard is empty — nothing to paste.',
        'files'
      ])
    }
  })

  it('refuses against a spreadsheet on either side', async () => {
    for (const side of ['left', 'right'] as const) {
      const { paste, store } = openPaste({ text: 'pasted' })
      store.receive(side, BOOK)
      await paste.request()
      expect([paste.prompt, store.notice]).toEqual([
        null,
        'Paste-to-compare works with text, not a spreadsheet.'
      ])
    }
  })

  it('loads copied files without asking, as dropped files are loaded', async () => {
    const { paste, store, clipboard } = openPaste({
      files: [fileAt('a.txt'), null, fileAt('b.txt')]
    })
    await paste.request()
    expect([store.left?.name, store.right?.name, paste.prompt, clipboard.reads]).toEqual([
      'a.txt',
      'b.txt',
      null,
      0
    ])
    clipboard.files = [fileAt('c.txt')]
    await paste.request()
    expect([store.pendingReplace?.length, paste.prompt]).toEqual([1, null])
  })
})

describe('the prompt between two opened files', () => {
  it('holds the two names until it is answered, and hands back the answer', async () => {
    const prompt = openPrompt()
    const asked = prompt.ask({ previous: 'a.txt', next: 'b.txt' })
    expect(prompt.prompt).toEqual({ previous: 'a.txt', next: 'b.txt' })
    prompt.choose('compare')
    expect([await asked, prompt.prompt]).toEqual(['compare', null])
  })

  it('answers the one before as a tab when it is asked again', async () => {
    const prompt = openPrompt()
    const first = prompt.ask({ previous: 'a', next: 'b' })
    const second = prompt.ask({ previous: 'b', next: 'c' })
    expect(await first).toBe('tab')
    expect(prompt.prompt).toEqual({ previous: 'b', next: 'c' })
    prompt.choose('tab')
    expect(await second).toBe('tab')
    prompt.choose('compare')
    expect(prompt.prompt).toBeNull()
  })
})

describe('files opened from outside', () => {
  it('opens one text file as an unsaved snippet that knows where it came from', async () => {
    const route = openRoute({
      disk: {
        '/work/config.yaml': { path: '/work/config.yaml', name: 'config.yaml', content: 'a: 1' }
      }
    })
    await route.openFromCli(['/work/config.yaml'])
    expect(route.desk.snippets).toEqual([
      {
        name: 'config.yaml',
        draft: {
          id: null,
          initialName: 'config.yaml',
          initialContent: 'a: 1',
          initialLanguage: 'yaml',
          initialTags: [],
          openedPath: '/work/config.yaml',
          openedFrom: '/work'
        }
      }
    ])
    expect([route.store.left, route.desk.newTabs]).toEqual([null, 0])
  })

  it('compares several opened together, on a tab it marks as its own', async () => {
    const route = openRoute({
      disk: {
        '/tmp/a.txt': fileAt('a.txt'),
        '/tmp/b.txt': fileAt('b.txt'),
        '/tmp/c.txt': fileAt('c.txt')
      }
    })
    await route.openFromCli(['/tmp/a.txt', '/tmp/b.txt'])
    expect([
      route.store.left?.name,
      route.store.right?.name,
      route.desk.isOpenWithTab,
      route.desk.newTabs
    ]).toEqual(['a.txt', 'b.txt', true, 0])
    await route.openFromCli(['/tmp/c.txt', '/tmp/a.txt'])
    expect([route.store.left?.name, route.store.right?.name, route.desk.newTabs]).toEqual([
      'c.txt',
      'a.txt',
      1
    ])
  })

  it('never fills a comparison set up by hand: it takes a new tab', async () => {
    const route = openRoute({
      disk: { '/tmp/b.txt': fileAt('b.txt'), '/tmp/c.txt': fileAt('c.txt') }
    })
    route.store.receive('left', fileAt('a.txt'))
    await route.openFromCli(['/tmp/b.txt', '/tmp/c.txt'])
    expect([route.store.left?.name, route.store.right?.name, route.desk.newTabs]).toEqual([
      'b.txt',
      'c.txt',
      1
    ])
  })

  it('says which files could not be opened when every tab is in use, and opens none', async () => {
    const route = openRoute({
      canHost: false,
      disk: { '/tmp/b.txt': fileAt('b.txt'), '/tmp/c.txt': fileAt('c.txt') }
    })
    route.store.receive('left', fileAt('a.txt'))
    await route.openFromCli(['/tmp/b.txt', '/tmp/c.txt'])
    expect(route.store.blockedFiles).toEqual(['/tmp/b.txt', '/tmp/c.txt'])
    expect(route.store.cliBlocked).toBe(
      "Can't open b.txt and c.txt — all 16 comparisons are in use. Close one and try again."
    )
    expect([route.store.left?.name, route.desk.newTabs]).toEqual(['a.txt', 0])
  })

  it('hands what is not plain text to the comparison, which says why or shows it', async () => {
    const route = openRoute({
      disk: { '/tmp/x.bin': { name: 'x.bin', error: 'binary' }, '/tmp/b.xlsx': BOOK }
    })
    await route.openFromCli(['/tmp/x.bin'])
    expect([route.store.notice, route.desk.snippets]).toEqual([
      '"x.bin" looks like a binary file — only text files can be compared.',
      []
    ])
    await route.openFromCli(['/tmp/b.xlsx'])
    expect([route.store.left?.name, route.desk.isOpenWithTab]).toEqual(['b.xlsx', true])
  })

  it('says so for a file that cannot be read, and goes on to the next', async () => {
    const route = openRoute({ disk: { '/tmp/b.txt': fileAt('b.txt') } })
    await route.openFromCli(['/gone/a.txt'])
    expect(route.store.notice).toBe('Could not open "a.txt".')
    await route.openFromCli(['C:\\gone\\x.txt', '/tmp/b.txt'])
    expect([route.store.notice, route.store.right?.name ?? route.store.left?.name]).toEqual([
      'Could not open "x.txt".',
      'b.txt'
    ])
  })

  it('does nothing for no files, or a read that comes to nothing', async () => {
    const route = openRoute({ disk: { '/tmp/a.txt': null } })
    await route.openFromCli(null)
    await route.openFromCli([])
    await route.openFromCli(['/tmp/a.txt'])
    expect([route.desk.snippets, route.store.left, route.store.notice]).toEqual([[], null, null])
  })

  it('asks whether a file opened beside one still open is compared with it', async () => {
    const opened = { title: 'Renamed', name: 'a.txt', path: '/tmp/a.txt' }
    const route = openRoute({
      openedTab: opened,
      disk: { '/tmp/a.txt': fileAt('a.txt'), '/tmp/b.txt': fileAt('b.txt') }
    })
    await route.openFromCli(['/tmp/b.txt'])
    expect(route.desk.asked).toEqual([{ previous: 'Renamed', next: 'b.txt' }])
    expect([route.desk.snippets.map((one) => one.name), route.desk.newTabs]).toEqual([['b.txt'], 0])
  })

  it('compares the two on a new tab where the answer is yes, under the name the first was opened by', async () => {
    const route = openRoute({
      answer: 'compare',
      openedTab: { name: 'a.txt', path: '/tmp/a.txt' },
      disk: { '/tmp/a.txt': fileAt('a.txt'), '/tmp/b.txt': fileAt('b.txt') }
    })
    await route.openFromCli(['/tmp/b.txt'])
    expect(route.desk.asked).toEqual([{ previous: 'a.txt', next: 'b.txt' }])
    expect([
      route.store.left?.name,
      route.store.right?.name,
      route.desk.newTabs,
      route.desk.snippets
    ]).toEqual(['a.txt', 'b.txt', 1, []])
  })

  it('does not compare when every tab is in use, and says which file', async () => {
    const route = openRoute({
      answer: 'compare',
      canHost: false,
      openedTab: { name: 'a.txt', path: '/tmp/a.txt' },
      disk: { '/tmp/a.txt': fileAt('a.txt'), '/tmp/b.txt': fileAt('b.txt') }
    })
    await route.openFromCli(['/tmp/b.txt'])
    expect([route.store.blockedFiles, route.desk.newTabs, route.store.left]).toEqual([
      ['/tmp/b.txt'],
      0,
      null
    ])
  })

  it('opens a picked file the same way, and nothing for a pick that was closed', async () => {
    const route = openRoute({ picked: fileAt('notes.md', '# Title') })
    await route.openFileAsSnippet()
    expect(route.desk.snippets.map((one) => [one.name, one.draft['initialLanguage']])).toEqual([
      ['notes.md', 'markdown']
    ])
    route.desk.picked = null
    await route.openFileAsSnippet()
    expect(route.desk.snippets).toHaveLength(1)
  })
})
