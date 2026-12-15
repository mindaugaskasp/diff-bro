import { beforeEach, describe, expect, it } from 'vitest'
import { TAG_PALETTE } from './rulesSubject'
import { type Library, formatTagFor, openLibrary } from './storeSubject'

const MAX_TAGS = 20
const PHP = '<?php echo 1;'

let library: Library

beforeEach(() => {
  library = openLibrary()
})

const createTagged = (name: string, tags: string[]): Promise<string | null> =>
  library.create({ name, content: 'x', language: 'plaintext', tags })

describe('the tags of a snippet', () => {
  it('start with none: untagged is the catch-all, and it is counted', async () => {
    expect(library.state()).toMatchObject({ entries: [], tags: {} })
    expect(library.defaultCount()).toBe(0)
    const id = await createTagged('loose note', [])
    expect(library.entry(id).tags).toEqual([])
    expect(library.defaultCount()).toBe(1)
  })

  it('are registered as it is created, each with a colour and a rank', async () => {
    await createTagged('find user', ['sql', 'postgres'])
    expect(library.state().tags).toEqual({
      sql: { color: TAG_PALETTE[0], rank: 1 },
      postgres: { color: TAG_PALETTE[1], rank: 2 }
    })
    expect(library.colorOf(' SQL ')).toBe(TAG_PALETTE[0])
    expect(library.colorOf('unknown')).toBeNull()
  })

  it('are cleaned, de-duplicated and capped at twenty', async () => {
    const many = Array.from({ length: MAX_TAGS + 4 }, (_unused, index) => `t${index.toString()}`)
    const id = await createTagged('many', ['Dup', ' dup ', '', ...many])
    expect(library.entry(id).tags).toHaveLength(MAX_TAGS)
    expect(library.entry(id).tags.slice(0, 2)).toEqual(['dup', 't0'])
    expect(new Set(library.entry(id).tags).size).toBe(MAX_TAGS)
  })

  it('take a colour the caller chose when it is in the palette, and the next free one otherwise', async () => {
    await library.create({
      name: 'one',
      content: 'x',
      language: 'plaintext',
      tags: ['chosen', 'refused'],
      tagColors: { chosen: TAG_PALETTE[6] ?? '', refused: '#123456' }
    })
    expect(library.colorOf('chosen')).toBe(TAG_PALETTE[6])
    expect(library.colorOf('refused')).toBe(TAG_PALETTE[0])
  })

  it('gain the format tag on a save: the language chosen, or the one detected, and none for plaintext', async () => {
    const config = await library.create({
      name: 'cfg',
      content: '{"a": 1, "b": 2}',
      language: 'auto'
    })
    expect(library.entry(config).tags).toEqual(['json'])
    const query = await library.create({
      name: 'q',
      content: 'SELECT 1',
      language: 'sql',
      tags: ['wip']
    })
    expect(library.entry(query).tags).toEqual(['wip', 'sql'])
    const note = await library.create({
      name: 'note',
      content: 'hello world',
      language: 'plaintext'
    })
    expect(library.entry(note).tags).toEqual([])
    expect(formatTagFor('sql', 'hello')).toBe('sql')
    expect(formatTagFor('auto', '{"a": 1, "b": 2}')).toBe('json')
    expect(formatTagFor(undefined, 'hello world')).toBeNull()
    expect(formatTagFor('plaintext', '{"a": 1}')).toBeNull()
  })

  it('keep the format tag when an edit hands back only the tags that are the person’s', async () => {
    const id = await library.create({ name: 'page', content: PHP, language: 'php', tags: ['work'] })
    expect(library.entry(id).tags).toEqual(['work', 'php'])
    await library.update(id, { name: 'page', content: PHP, language: 'php', tags: ['work', 'new'] })
    expect(library.entry(id).tags).toEqual(['work', 'new', 'php'])
  })

  it('are kept whole when there are twenty of the person’s own: the format tag is what the cap drops', async () => {
    const own = Array.from({ length: MAX_TAGS }, (_unused, index) => `t${index.toString()}`)
    const id = await library.create({ name: 'full', content: PHP, language: 'php', tags: own })
    expect(library.entry(id).tags).toEqual(own)
    await library.update(id, { name: 'full', content: PHP, language: 'php', tags: own })
    expect(library.entry(id).tags).toEqual(own)
  })
})

describe('the registry of tags', () => {
  it('lists the tags in use, most recently used first, with how many snippets carry each', async () => {
    await createTagged('a', ['first'])
    await createTagged('b', ['second'])
    await createTagged('c', ['second'])
    await createTagged('d', [])
    expect(library.tagList()).toEqual([
      { name: 'second', color: TAG_PALETTE[1], rank: 3, count: 2 },
      { name: 'first', color: TAG_PALETTE[0], rank: 1, count: 1 }
    ])
    expect(library.defaultCount()).toBe(1)
  })

  it('leaves a tag no snippet carries out of the list, and keeps its colour', async () => {
    const id = await createTagged('a', ['gone'])
    library.remove(id ?? '')
    expect(library.tagList()).toEqual([])
    expect(library.colorOf('gone')).toBe(TAG_PALETTE[0])
  })

  it('registers names for another store: cleaned, capped, known ones touched', () => {
    expect(library.registerTags(['Ops', 'ops', ' ', 'sql'])).toEqual(['ops', 'sql'])
    expect(library.registerTags(null)).toEqual([])
    expect(library.registerTags(['ops'])).toEqual(['ops'])
    expect(library.state().tags).toMatchObject({ ops: { rank: 3 }, sql: { rank: 2 } })
    expect(library.registerTags(['new'], { new: TAG_PALETTE[9] })).toEqual(['new'])
    expect(library.colorOf('new')).toBe(TAG_PALETTE[9])
  })

  it('moves a tag to the front when it is touched, and that is kept', async () => {
    await createTagged('a', ['first'])
    await createTagged('b', ['second'])
    library.touchTag(' First ')
    library.touchTag('unknown')
    expect(
      library
        .reopen()
        .tagList()
        .map((row) => row.name)
    ).toEqual(['first', 'second'])
  })

  it('recolours a tag only with a colour of the palette', async () => {
    await createTagged('a', ['t'])
    library.recolorTag('t', TAG_PALETTE[3] ?? '')
    library.recolorTag('t', '#123456')
    library.recolorTag('unknown', TAG_PALETTE[4] ?? '')
    expect(library.reopen().colorOf('t')).toBe(TAG_PALETTE[3])
  })

  it('renames a tag on every snippet and in the registry, keeping its colour', async () => {
    const first = await createTagged('a', ['old'])
    const second = await createTagged('b', ['old', 'keep'])
    const color = library.colorOf('old')
    library.renameTag('Old', ' New ')
    expect(library.state().tags).not.toHaveProperty('old')
    expect(library.colorOf('new')).toBe(color)
    expect(library.entry(first).tags).toEqual(['new'])
    expect(library.reopen().entry(second).tags).toEqual(['keep', 'new'])
  })

  it('merges into a tag that exists, without doubling it on a snippet that has both', async () => {
    const id = await createTagged('a', ['old', 'kept'])
    const color = library.colorOf('kept')
    library.renameTag('old', 'kept')
    expect(library.entry(id).tags).toEqual(['kept'])
    expect(library.colorOf('kept')).toBe(color)
  })

  it('ignores a rename of an unknown tag, to nothing, or to itself', async () => {
    const id = await createTagged('a', ['same'])
    library.renameTag('unknown', 'new')
    library.renameTag('same', '  ')
    library.renameTag('same', 'SAME')
    expect(library.entry(id).tags).toEqual(['same'])
    expect(Object.keys(library.state().tags)).toEqual(['same'])
  })
})

describe('deleting a tag', () => {
  it('takes it off every snippet and out of the registry, and deletes no snippet', async () => {
    const id = await createTagged('a', ['gone', 'stay'])
    library.deleteTag(' Gone ')
    library.deleteTag('unknown')
    expect(library.state().tags).not.toHaveProperty('gone')
    expect(library.reopen().entry(id).tags).toEqual(['stay'])
  })

  it('takes it out of the sidebar filter, which would otherwise hide every row', async () => {
    await createTagged('a', ['gone', 'stay'])
    library.sidebarTags(['gone', 'stay'])
    library.deleteTag('gone')
    expect(library.sidebarTags()).toEqual(['stay'])
  })

  it('takes it off saved diffs too: they draw from the same registry', async () => {
    await createTagged('a', ['gone'])
    await library.saveDiff('a diff', ['gone', 'stay'])
    library.deleteTag('gone')
    expect(library.diffs()).toEqual([{ name: 'a diff', tags: ['stay'] }])
  })

  it('says what a tag holds before anything goes', async () => {
    await createTagged('a', ['t'])
    await createTagged('b', ['t', 'other'])
    await library.saveDiff('d', ['t'])
    expect(library.taggedCount(' T ')).toEqual({ snippets: 2, diffs: 1 })
    expect(library.taggedCount('unknown')).toEqual({ snippets: 0, diffs: 0 })
    expect(library.state().entries).toHaveLength(2)
  })

  it('can take with it every snippet and saved diff that carries it, alone or among others', async () => {
    await createTagged('doomed', ['gone'])
    await createTagged('multi', ['gone', 'stay'])
    await createTagged('spared', ['stay'])
    await library.saveDiff('doomed diff', ['gone'])
    await library.saveDiff('spared diff', ['stay'])
    library.deleteTag('gone', true)
    expect(library.state().entries.map((entry) => entry.name)).toEqual(['Spared'])
    expect(library.diffs().map((diff) => diff.name)).toEqual(['spared diff'])
    expect(library.state().tags).toHaveProperty('stay')
    expect(library.state().tags).not.toHaveProperty('gone')
  })
})

describe('the delete confirmation', () => {
  it('holds what was asked, and deletes nothing when it is cancelled', async () => {
    const id = await createTagged('doomed', ['t'])
    library.requestDelete('snippet', id, 'doomed')
    expect(library.state().pendingDelete).toEqual({ type: 'snippet', id, name: 'doomed' })
    library.cancelDelete()
    expect(library.state()).toMatchObject({ pendingDelete: null })
    expect(library.state().entries).toHaveLength(1)
  })

  it('removes the snippet once confirmed, and does nothing with nothing pending', async () => {
    const id = await createTagged('doomed', ['t'])
    library.requestDelete('snippet', id, 'doomed')
    library.confirmDelete()
    expect(library.state()).toMatchObject({ pendingDelete: null, entries: [] })
    expect(() => {
      library.confirmDelete()
    }).not.toThrow()
  })

  it('removes a tag once confirmed, and with it what carries it only when that was asked', async () => {
    const kept = await createTagged('has-tag', ['victim'])
    library.requestDelete('tag', 'victim', 'victim')
    library.confirmDelete()
    expect(library.state().tags).not.toHaveProperty('victim')
    expect(library.entry(kept).tags).toEqual([])
    await createTagged('doomed', ['other'])
    library.requestDelete('tag', 'other', 'other')
    library.confirmDelete(true)
    expect(library.state().entries.map((entry) => entry.name)).toEqual(['Has-tag'])
  })
})
