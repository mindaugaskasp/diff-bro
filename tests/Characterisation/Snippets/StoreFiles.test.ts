import { beforeEach, describe, expect, it } from 'vitest'
import { TAG_PALETTE } from './rulesSubject'
import { type Library, URL_LANGUAGE, openLibrary } from './storeSubject'

let library: Library

beforeEach(() => {
  library = openLibrary()
})

const namesOf = (entries: readonly { name: string }[]): string[] =>
  entries.map((entry) => entry.name)

describe('the library as a bundle', () => {
  it('holds every snippet in the clear with its language, mask and tags, and the colours of the tags it uses', async () => {
    await library.create({ name: 'query', content: 'SELECT 1', language: 'sql', tags: ['ops'] })
    await library.create({ name: 'key', content: 'sk-1', language: 'plaintext', isSecret: true })
    library.registerTags(['unused'])
    expect(await library.fullBundle()).toEqual({
      snippets: [
        {
          name: 'Query',
          content: 'SELECT 1',
          language: 'sql',
          secret: false,
          tags: ['ops', 'sql']
        },
        { name: 'Key', content: 'sk-1', language: 'plaintext', secret: true, tags: [] }
      ],
      tags: { ops: { color: TAG_PALETTE[0] }, sql: { color: TAG_PALETTE[1] } }
    })
  })

  it('carries no history, and leaves out a snippet that does not open', async () => {
    const id = await library.create({ name: 'config', content: 'v1' })
    await library.update(id, { name: 'config', content: 'v2', isContentChanged: true })
    const broken = await library.create({ name: 'broken', content: 'x' })
    library.alter(broken, { aadSalt: 'tampered' })
    const bundle = await library.fullBundle()
    expect(bundle.snippets.map((snippet) => snippet['content'])).toEqual(['v2'])
    expect(JSON.stringify(bundle)).not.toContain('history')
  })

  it('never carries a link: a URL snippet stays on this machine', async () => {
    expect(URL_LANGUAGE).toBe('url')
    await library.create({ name: 'board', content: 'https://example.com/board', language: 'url' })
    await library.create({ name: 'note', content: 'plain text', language: 'plaintext' })
    expect((await library.fullBundle()).snippets.map((snippet) => snippet['name'])).toEqual([
      'Note'
    ])
  })

  it('is merged in on a restore: snippets appended sealed, unmarked, with their masks', async () => {
    await library.create({ name: 'mine', content: 'x', language: 'plaintext' })
    const mine = library.newRow()
    await library.restoreBundle({
      snippets: [
        { name: 'key', content: 'sk-1', language: 'plaintext', secret: true, tags: ['ops'] },
        { name: 'loose', content: 'y', language: 'plaintext', secret: 'yes', tags: 'ops' }
      ],
      tags: {}
    })
    const [, key, loose] = library.state().entries
    expect(key).toMatchObject({ name: 'Key', secret: true, tags: ['ops'] })
    expect(loose).toMatchObject({ name: 'Loose', secret: false, tags: [] })
    expect(await library.load(key?.id ?? '')).toBe('sk-1')
    expect(library.newRow()).toBe(mine)
  })

  it('never plants a link from a bundle', async () => {
    await library.restoreBundle({
      snippets: [
        { name: 'board', content: 'https://example.com', language: 'url' },
        { name: 'note', content: 'plain', language: 'plaintext' }
      ]
    })
    expect(namesOf(library.state().entries)).toEqual(['Note'])
  })

  it('brings colours only for tags this library does not know, and only from the palette', async () => {
    await library.create({ name: 'mine', content: 'x', language: 'plaintext', tags: ['known'] })
    await library.restoreBundle({
      snippets: [],
      tags: {
        known: { color: TAG_PALETTE[9] },
        ' Fresh ': { color: TAG_PALETTE[7] },
        odd: { color: '#123456' },
        bare: null,
        ' ': { color: TAG_PALETTE[8] }
      }
    })
    expect(library.state().tags).toEqual({
      known: { color: TAG_PALETTE[0], rank: 1 },
      fresh: { color: TAG_PALETTE[7], rank: 2 },
      odd: { color: TAG_PALETTE[1], rank: 3 },
      bare: { color: TAG_PALETTE[2], rank: 4 }
    })
  })

  it('restores nothing from a bundle that is nothing', async () => {
    await library.restoreBundle(null)
    await library.restoreBundle({})
    expect(library.state()).toMatchObject({ entries: [], tags: {} })
  })
})

describe('exporting snippets to a file', () => {
  it('hands main the whole library and the passphrase, under the default name', async () => {
    await library.create({ name: 'query', content: 'SELECT 1', language: 'sql' })
    expect(await library.exportAll('pw')).toEqual({ path: '/out/file.diffbrosnip' })
    expect(library.main.exported).toEqual([
      { bundle: await library.fullBundle(), passphrase: 'pw', defaultName: 'diffbro-snippets' }
    ])
  })

  it('exports the snippets carrying one tag, named after it', async () => {
    await library.create({ name: 'keep', content: 'A', language: 'plaintext', tags: ['wanted'] })
    await library.create({ name: 'skip', content: 'B', language: 'plaintext', tags: ['other'] })
    await library.exportTag(' Wanted ', 'pw')
    const [sent] = library.main.exported
    expect(sent).toMatchObject({ passphrase: 'pw', defaultName: 'wanted' })
    expect(sent?.bundle['snippets']).toMatchObject([{ name: 'Keep' }])
    expect(sent?.bundle['tags']).toEqual({ wanted: { color: TAG_PALETTE[0] } })
  })

  it.each([[''], [null]])(
    'exports the untagged snippets for the tag %j, named default',
    async (tag) => {
      await library.create({ name: 'loose', content: 'A', language: 'plaintext' })
      await library.create({ name: 'tagged', content: 'B', language: 'plaintext', tags: ['t'] })
      await library.exportTag(tag, 'pw')
      const [sent] = library.main.exported
      expect(sent?.defaultName).toBe('default')
      expect(sent?.bundle['snippets']).toMatchObject([{ name: 'Loose' }])
    }
  )
})

describe('importing snippets from a file', () => {
  const bundle = {
    snippets: [{ name: 'find user', content: 'SELECT 1', language: 'sql', tags: ['sql'] }],
    tags: { sql: { color: TAG_PALETTE[5] } }
  }

  it('restores what the file held, tags and colours intact, and says a stranger signed it', async () => {
    library.main.opened = { bundle, signer: null }
    expect(await library.importSnippets('pw')).toEqual({
      bundle,
      signer: null,
      signerNote: 'Signed, but not by any of your trusted keys — treat these snippets as untrusted.'
    })
    const [entry] = library.state().entries
    expect(entry).toMatchObject({ name: 'Find user', tags: ['sql'] })
    expect(library.colorOf('sql')).toBe(TAG_PALETTE[5])
    expect(await library.load(entry?.id ?? '')).toBe('SELECT 1')
  })

  it('names the trusted key that signed it', async () => {
    library.main.opened = { bundle, signer: 'fp-ana' }
    library.main.trusted = [
      { fingerprint: 'fp-ben', label: 'Ben' },
      { fingerprint: 'fp-ana', label: 'Ana' }
    ]
    expect(await library.importSnippets('pw')).toMatchObject({
      signerNote: 'Signed by trusted key “Ana”.'
    })
  })

  it('round-trips an export into a fresh library, masks included', async () => {
    await library.create({
      name: 'key',
      content: 'sk-live-1',
      language: 'plaintext',
      isSecret: true
    })
    await library.create({ name: 'note', content: 'plain', language: 'plaintext', tags: ['t'] })
    await library.exportAll('pw')
    const [sent] = library.main.exported
    const fresh = library.openEmpty()
    fresh.main.opened = { bundle: sent?.bundle, signer: null }
    await fresh.importSnippets('pw')
    expect(fresh.state().entries).toMatchObject([
      { name: 'Key', secret: true, tags: [] },
      { name: 'Note', secret: false, tags: ['t'] }
    ])
    expect(await fresh.load(fresh.state().entries[0]?.id ?? '')).toBe('sk-live-1')
  })

  it('restores nothing and says why, in words, when the file does not open', async () => {
    library.main.opened = { refusal: 'wrong-passphrase' }
    const answer = await library.importSnippets('nope')
    expect(answer['refusal']).toBe('wrong-passphrase')
    expect(typeof answer['message']).toBe('string')
    expect(answer['message']).not.toBe('')
    expect(library.state().entries).toEqual([])
  })

  it('says a refusal it has no words for failed', async () => {
    library.main.opened = { refusal: 'no-such-code' }
    expect(await library.importSnippets('pw')).toEqual({
      refusal: 'no-such-code',
      message: 'Import failed.'
    })
  })

  it('restores nothing, and says nothing, when the dialog is closed', async () => {
    expect(await library.importSnippets('pw')).toEqual({ isCancelled: true })
    expect(library.state().entries).toEqual([])
  })
})

describe('importing snippets from a text file', () => {
  it('seals each VS Code snippet into the library, unmarked', async () => {
    library.main.picked = {
      name: 'x.code-snippets.json',
      content: JSON.stringify({ Log: { body: ['a', 'b'] }, Hi: { body: 'hello' } })
    }
    expect(await library.importFromFile()).toEqual({ count: 2 })
    const [log, greeting] = library.state().entries
    expect([log?.name, greeting?.name]).toEqual(['Log', 'Hi'])
    expect(log?.tags).toEqual(['imported'])
    expect(await library.load(log?.id ?? '')).toBe('a\nb')
    expect(library.newRow()).toBeNull()
  })

  it('adds nothing when the picker is closed, the file is refused, or it is too large', async () => {
    expect(await library.importFromFile()).toEqual({ isCancelled: true })
    library.main.picked = { refusal: 'too-large' }
    expect(await library.importFromFile()).toEqual({ count: 0 })
    library.main.picked = { name: 'odd.bin', content: 7 }
    expect(await library.importFromFile()).toEqual({ count: 0 })
    library.main.picked = { name: 'big.txt', content: 'x'.repeat(1_000_001) }
    expect(await library.importFromFile()).toEqual({ refusal: 'too-large' })
    expect(library.state().entries).toEqual([])
  })

  it('counts only what could be sealed', async () => {
    library.main.picked = { name: 'note.txt', content: 'text' }
    library.main.isKeyAvailable = false
    expect(await library.importFromFile()).toEqual({ count: 0 })
  })
})

describe('the library across windows and launches', () => {
  it('reads again what another window kept', async () => {
    await library.create({ name: 'first', content: 'x' })
    const other = library.reopen()
    await other.create({ name: 'second', content: 'y' })
    expect(namesOf(library.state().entries)).toEqual(['First'])
    library.reload()
    expect(namesOf(library.state().entries)).toEqual(['First', 'Second'])
  })

  it('opens a snippet the launcher just saved, reading again only when it is not known yet', async () => {
    const known = await library.create({ name: 'known', content: 'x' })
    const other = library.reopen()
    const fresh = await other.create({ name: 'fresh', content: 'y' })
    library.openFromLauncher(known ?? '')
    expect(library.state().editing).toEqual({ id: known })
    expect(library.state().entries).toHaveLength(1)
    library.openFromLauncher(fresh ?? '')
    expect(library.state().editing).toEqual({ id: fresh })
    expect(library.state().entries).toHaveLength(2)
  })

  it.each([
    ['no file', undefined],
    [
      'a file from before tags',
      { categories: [{ id: 'c' }], entries: [{ id: 'e1', name: 'old' }] }
    ],
    ['a file of another shape', { entries: 'none' }]
  ])('starts empty over %s', (_what, kept) => {
    expect(openLibrary(kept).state()).toMatchObject({ entries: [], tags: {} })
  })

  it('starts empty over a file that does not parse', () => {
    localStorage.setItem('diffbro.snippets', '{not json')
    expect(library.reopen().state().entries).toEqual([])
  })

  it('makes an older or hand-edited entry safe for a row to read', () => {
    const kept = openLibrary({
      tags: {},
      entries: [
        { id: 'a', iv: 'i', ['data']: 'd', createdAt: 1000 },
        { id: 'b', name: 'B', createdAt: 5, updatedAt: 9, tags: ['ok', 5, null], secret: 'yes' },
        { id: 'c', name: 'C', tags: [], secret: true }
      ]
    })
    const [bare, edited, masked] = kept.state().entries
    expect(bare).toMatchObject({
      name: 'Untitled snippet',
      tags: [],
      secret: false,
      updatedAt: 1000
    })
    expect(edited).toMatchObject({ tags: ['ok'], secret: false, updatedAt: 9, history: [] })
    expect(masked?.secret).toBe(true)
  })

  it('starts with every dialog closed and no key error', () => {
    expect(library.state()).toMatchObject({
      pendingExport: null,
      isImportPending: false,
      editing: null,
      pendingFill: null,
      pendingDelete: null,
      keyError: null
    })
  })
})

describe('what other parts of the window ask of the library', () => {
  it('opens the editor on a new snippet with content and a language, and no name', () => {
    library.startNewSnippetFrom('{"a":1}', 'json')
    expect(library.state().editing).toEqual({
      id: null,
      initialContent: '{"a":1}',
      initialLanguage: 'json',
      initialTags: []
    })
    library.startNewSnippetFrom('plain text', '')
    expect(library.state().editing).toMatchObject({ initialLanguage: 'auto' })
  })

  it('says whether it holds a diagram, chosen or detected', () => {
    expect(library.hasDiagrams()).toBe(false)
    library.put([
      { id: 'a', language: 'json', detected: 'json' },
      { id: 'b', language: 'auto', detected: 'plaintext' }
    ])
    expect(library.hasDiagrams()).toBe(false)
    library.put([{ id: 'a', language: 'mermaid', detected: 'plaintext' }])
    expect(library.hasDiagrams()).toBe(true)
    library.put([{ id: 'b', language: 'auto', detected: 'mermaid' }])
    expect(library.hasDiagrams()).toBe(true)
  })

  it('marks the row a create just made, one row at a time, unless told not to', async () => {
    expect(library.newRow()).toBeNull()
    const first = await library.create({ name: 'first', content: 'a' })
    expect(library.newRow()).toBe(first)
    const second = await library.create({ name: 'second', content: 'b' })
    expect(library.newRow()).toBe(second)
    await library.create({ name: 'quiet', content: 'c', shouldMark: false })
    expect(library.newRow()).toBe(second)
  })
})
