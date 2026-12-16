import { beforeEach, describe, expect, it } from 'vitest'
import { type Library, languageOf, openLibrary } from './storeSubject'

const DIAGRAM = 'flowchart TD\n  A --> B'
const MAX_HISTORY = 20

let library: Library

beforeEach(() => {
  library = openLibrary()
})

async function createEach(names: readonly string[]): Promise<void> {
  for (const name of names) await library.create({ name, content: name })
}

const namesOf = (entries: readonly { name: string }[]): string[] =>
  entries.map((entry) => entry.name)

describe('a first-time library', () => {
  it('is seeded with three examples through the ordinary sealed path', async () => {
    expect(await library.isSeeded()).toBe(true)
    const { entries } = library.state()
    expect(namesOf(entries)).toEqual([
      'Example — Mermaid diagram, v2',
      'Example — Mermaid diagram',
      'Example — Claude review prompt'
    ])
    expect(entries.every((entry) => entry.tags.includes('example'))).toBe(true)
    expect(library.keptText()).not.toContain('flowchart')
  })

  it('seeds a diagram and its second version, each opening to its own text', async () => {
    await library.isSeeded()
    const [second, first] = library.state().entries.map((entry) => entry.id)
    expect(languageOf(library.entry(first ?? null))).toBe('mermaid')
    expect(await library.load(first ?? null)).toContain('Expand for a zoomable view')
    expect(await library.load(second ?? null)).toContain('Expand to zoom and pan')
  })

  it('wears no new-row mark: a seeded row is not one the person made', async () => {
    await library.isSeeded()
    expect(library.newRow()).toBeNull()
  })

  it('is not seeded, and holds nothing, while the key is unavailable', async () => {
    library.main.isKeyAvailable = false
    expect(await library.isSeeded()).toBe(false)
    expect(library.state().entries).toHaveLength(0)
  })
})

describe("a snippet's language", () => {
  it('is recorded as detected, so an auto snippet still resolves', async () => {
    const id = await library.create({ name: 'diagram', content: DIAGRAM, language: 'auto' })
    expect(library.entry(id).language).toBe('auto')
    expect(languageOf(library.entry(id))).toBe('mermaid')
  })

  it('is auto when none is given', async () => {
    const id = await library.create({ name: 'diagram', content: DIAGRAM })
    expect(library.entry(id).language).toBe('auto')
  })

  it('is the one chosen, over detection', async () => {
    const id = await library.create({ name: 'as text', content: DIAGRAM, language: 'plaintext' })
    expect(languageOf(library.entry(id))).toBe('plaintext')
    expect(library.entry(id).detected).toBe('mermaid')
  })

  it('is detected again when the content is edited', async () => {
    const id = await library.create({ name: 'note', content: 'just a note', language: 'auto' })
    expect(languageOf(library.entry(id))).toBe('plaintext')
    await library.update(id, { name: 'note', content: DIAGRAM, language: 'auto' })
    expect(languageOf(library.entry(id))).toBe('mermaid')
  })

  it('keeps the language it had when an edit names none', async () => {
    const id = await library.create({ name: 'query', content: 'SELECT 1', language: 'sql' })
    await library.update(id, { name: 'query', content: 'SELECT 2' })
    expect(library.entry(id).language).toBe('sql')
  })

  it('is filled in, and kept, the first time an older entry is opened', async () => {
    const id = await library.create({ name: 'legacy', content: DIAGRAM, language: 'auto' })
    library.alter(id, { detected: undefined })
    expect(languageOf(library.entry(id))).toBe('plaintext')
    await library.load(id)
    expect(languageOf(library.entry(id))).toBe('mermaid')
    expect(library.reopen().entry(id).detected).toBe('mermaid')
  })

  it('replaces a stale verdict of an auto snippet the next time it is opened', async () => {
    const id = await library.create({ name: 'legacy', content: DIAGRAM, language: 'auto' })
    library.alter(id, { detected: 'plaintext' })
    await library.load(id)
    expect(languageOf(library.entry(id))).toBe('mermaid')
  })

  it('leaves a chosen language alone however the content reads', async () => {
    const id = await library.create({ name: 'as text', content: DIAGRAM, language: 'plaintext' })
    library.alter(id, { detected: 'plaintext' })
    await library.load(id)
    expect(library.entry(id).detected).toBe('plaintext')
  })

  it('reads as plaintext for an auto entry saved before detection was recorded', () => {
    expect(languageOf({ language: 'auto' })).toBe('plaintext')
    expect(languageOf({ language: 'json' })).toBe('json')
    expect(languageOf({ language: 'auto', detected: 'sql' })).toBe('sql')
  })

  it('records the distinct blanks of a claude prompt, and none for any other language', async () => {
    const prompt = await library.create({
      name: 'prompt',
      content: 'Fix {{file}} for {{issue}}, then re-check {{file}}',
      language: 'claude'
    })
    expect(library.entry(prompt).vars).toEqual(['file', 'issue'])
    const page = await library.create({
      name: 'page',
      content: '<b>{{ user }}</b>',
      language: 'html'
    })
    expect(library.entry(page).vars).toEqual([])
    await library.update(prompt, { name: 'prompt', content: 'Fix {{bug}}' })
    expect(library.entry(prompt).vars).toEqual(['bug'])
  })
})

describe('creating and editing a snippet', () => {
  it('keeps the content sealed and everything a row reads in plain sight', async () => {
    const id = await library.create({
      name: 'find user',
      content: 'SELECT * FROM users',
      language: 'sql',
      tags: ['postgres']
    })
    expect(library.entry(id)).toMatchObject({
      name: 'Find user',
      language: 'sql',
      detected: 'sql',
      favorite: false,
      secret: false,
      tags: ['postgres', 'sql']
    })
    expect(library.keptText()).toContain('postgres')
    expect(library.keptText()).not.toContain('SELECT * FROM users')
    expect(await library.load(id)).toBe('SELECT * FROM users')
    expect(library.reopen().entry(id)).toEqual({ ...library.entry(id), history: [] })
  })

  it('creates nothing, and says why, while the key is unavailable', async () => {
    library.main.isKeyAvailable = false
    expect(await library.create({ name: 'note', content: 'x' })).toBeNull()
    expect(library.state()).toMatchObject({ entries: [], keyError: 'vault-key-unavailable' })
    expect(library.keptText()).toBeNull()
  })

  it('seals again, renames, changes the syntax and retags on an edit', async () => {
    const id = await library.create({ name: 'todo', content: 'old', language: 'auto', tags: ['a'] })
    await library.update(id, {
      name: 'renamed',
      content: 'new content',
      language: 'python',
      tags: ['b', 'c']
    })
    expect(library.entry(id)).toMatchObject({
      name: 'Renamed',
      language: 'python',
      tags: ['b', 'c', 'python']
    })
    expect(await library.load(id)).toBe('new content')
  })

  it('keeps its tags when an edit names none, and ignores an edit of one that is gone', async () => {
    const id = await library.create({ name: 'todo', content: 'old', tags: ['a'] })
    await library.update(id, { name: 'todo', content: 'newer' })
    expect(library.entry(id).tags).toEqual(['a'])
    await expect(library.update('gone', { name: 'x', content: 'y' })).resolves.toBeUndefined()
    expect(library.state().entries).toHaveLength(1)
  })

  it('sentence-cases the name on create, on edit and on restore', async () => {
    const id = await library.create({ name: 'auth token', content: 'x' })
    expect(library.entry(id).name).toBe('Auth token')
    await library.update(id, { name: 'refresh token', content: 'x' })
    expect(library.entry(id).name).toBe('Refresh token')
    await library.restoreBundle({ snippets: [{ name: 'from a bundle', content: 'y' }] })
    expect(namesOf(library.state().entries)).toContain('From a bundle')
  })

  it('names a snippet created without a name by the minute, and keeps the old name on a blank edit', async () => {
    const id = await library.create({ name: '   ', content: 'x' })
    expect(library.entry(id).name).toMatch(/^Untitled \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/u)
    const named = await library.create({ name: 'kept', content: 'x' })
    await library.update(named, { name: '  ', content: 'y' })
    expect(library.entry(named).name).toBe('Kept')
  })

  it('stamps both times together on create, and only the second on an edit', async () => {
    const id = await library.create({ name: 'note', content: 'x' })
    const { createdAt, updatedAt } = library.entry(id)
    expect(createdAt).toBeGreaterThan(0)
    expect(updatedAt).toBe(createdAt)
    library.alter(id, { updatedAt: createdAt - 5000 })
    await library.update(id, { name: 'note', content: 'y' })
    expect(library.entry(id).createdAt).toBe(createdAt)
    expect(library.entry(id).updatedAt).toBeGreaterThanOrEqual(createdAt)
    expect(await library.load(id)).toBe('y')
  })

  it('changes nothing, and says why, when an edit cannot be sealed', async () => {
    const id = await library.create({ name: 'note', content: 'x' })
    const before = library.entry(id)
    library.main.isKeyAvailable = false
    await library.update(id, { name: 'nope', content: 'z' })
    expect(library.entry(id)).toEqual(before)
    expect(library.state().keyError).toBe('vault-key-unavailable')
  })

  it('never binds the box to anything an edit changes', async () => {
    const id = await library.create({ name: 'note', content: 'payload', tags: ['x'] })
    const salt = library.entry(id).aadSalt
    await library.update(id, { name: 'renamed', content: 'payload', tags: ['y', 'z'] })
    expect(library.entry(id).aadSalt).toBe(salt)
    expect(await library.load(id)).toBe('payload')
  })

  it('removes an entry and keeps the rest', async () => {
    const id = await library.create({ name: 'gone', content: 'x' })
    await library.create({ name: 'kept', content: 'y' })
    library.remove(id ?? '')
    expect(namesOf(library.reopen().state().entries)).toEqual(['Kept'])
  })
})

describe('opening a snippet', () => {
  it('answers nothing for one that is not there', async () => {
    expect(await library.load('gone')).toBeNull()
  })

  it('drops one whose binding was tampered with', async () => {
    const id = await library.create({ name: 'victim', content: 'secret' })
    library.alter(id, { aadSalt: 'tampered' })
    expect(await library.load(id)).toBeNull()
    expect(library.state().entries).toHaveLength(0)
    expect(library.reopen().state().entries).toHaveLength(0)
  })

  it('never drops one while the key is unavailable: it says so, and opens it once the key is back', async () => {
    const id = await library.create({ name: 'keep', content: 'never lose me' })
    library.main.isKeyAvailable = false
    expect(await library.load(id)).toBeNull()
    expect(library.state()).toMatchObject({ keyError: 'vault-key-unavailable' })
    expect(library.state().entries).toHaveLength(1)
    library.main.isKeyAvailable = true
    expect(await library.load(id)).toBe('never lose me')
    expect(library.state().keyError).toBeNull()
  })
})

describe("a snippet's history", () => {
  it('keeps the superseded box on a content edit, openable, stamped with when it was written', async () => {
    const id = await library.create({ name: 'config', content: 'v1', shouldMark: false })
    const writtenAt = library.entry(id).updatedAt
    await library.update(id, { name: 'config', content: 'v2', isContentChanged: true })
    expect(library.entry(id).history).toHaveLength(1)
    expect(library.entry(id).history?.[0]?.savedAt).toBe(writtenAt)
    expect(await library.loadVersion(id, 0)).toBe('v1')
    expect(await library.load(id)).toBe('v2')
  })

  it('gains nothing on an edit of the name or tags alone', async () => {
    const id = await library.create({ name: 'config', content: 'v1' })
    await library.update(id, { name: 'renamed', content: 'v1', isContentChanged: false })
    expect(library.entry(id).history ?? []).toHaveLength(0)
  })

  it('survives a relaunch and holds twenty versions, the oldest first out', async () => {
    const id = await library.create({ name: 'config', content: 'v0' })
    for (let edit = 1; edit <= MAX_HISTORY + 2; edit += 1) {
      await library.update(id, {
        name: 'config',
        content: `v${edit.toString()}`,
        isContentChanged: true
      })
    }
    const fresh = library.reopen()
    expect(fresh.entry(id).history).toHaveLength(MAX_HISTORY)
    expect(await fresh.loadVersion(id, 0)).toBe('v2')
    expect(await fresh.loadVersion(id, MAX_HISTORY - 1)).toBe(`v${(MAX_HISTORY + 1).toString()}`)
    expect(await fresh.load(id)).toBe(`v${(MAX_HISTORY + 2).toString()}`)
  })

  it('answers nothing for a version or a snippet that is not there', async () => {
    const id = await library.create({ name: 'config', content: 'v1' })
    expect(await library.loadVersion(id, 0)).toBeNull()
    expect(await library.loadVersion('nope', 0)).toBeNull()
  })

  it('answers nothing for a tampered version, and never drops the snippet for it', async () => {
    const id = await library.create({ name: 'config', content: 'v1' })
    await library.update(id, { name: 'config', content: 'v2', isContentChanged: true })
    const [version] = library.entry(id).history ?? []
    library.alter(id, {
      history: [{ ...version, ['data']: version?.data.replace(/^../u, 'ff') }]
    })
    expect(await library.loadVersion(id, 0)).toBeNull()
    expect(library.state().entries).toHaveLength(1)
    expect(await library.load(id)).toBe('v2')
  })

  it('says the key is unavailable when a version cannot be opened for it', async () => {
    const id = await library.create({ name: 'config', content: 'v1' })
    await library.update(id, { name: 'config', content: 'v2', isContentChanged: true })
    library.main.isKeyAvailable = false
    expect(await library.loadVersion(id, 0)).toBeNull()
    expect(library.state().keyError).toBe('vault-key-unavailable')
  })
})

describe('favourites and the order of the list', () => {
  it('lists the newest first, and lifts a starred snippet out into favourites', async () => {
    const first = await library.create({ name: 'A', content: 'x' })
    const second = await library.create({ name: 'B', content: 'x' })
    library.alter(first, { createdAt: 1000 })
    library.alter(second, { createdAt: 2000 })
    expect(library.favorites()).toHaveLength(0)
    expect(namesOf(library.others())).toEqual(['B', 'A'])
    library.toggleFavorite(first)
    expect(namesOf(library.favorites())).toEqual(['A'])
    expect(namesOf(library.others())).toEqual(['B'])
    expect(library.keptText()).toContain('"favorite":true')
    library.toggleFavorite(first)
    library.toggleFavorite('gone')
    expect(library.favorites()).toHaveLength(0)
  })

  it('orders favourites newest first too', async () => {
    await createEach(['Old', 'Mid', 'New'])
    const made: Record<string, number> = { Old: 1000, Mid: 2000, New: 3000 }
    for (const entry of library.state().entries)
      library.alter(entry.id, { createdAt: made[entry.name] })
    const idOf = (name: string): string =>
      library.state().entries.find((entry) => entry.name === name)?.id ?? ''
    library.toggleFavorite(idOf('Old'))
    library.toggleFavorite(idOf('New'))
    expect(namesOf(library.favorites())).toEqual(['New', 'Old'])
    expect(namesOf(library.others())).toEqual(['Mid'])
  })

  it('shows a group in the order the reader set, which survives a relaunch', async () => {
    await createEach(['a', 'b', 'c'])
    const before = namesOf(library.others())
    library.reorder('listed', 0, 3)
    const wanted = [before[1], before[2], before[0]]
    expect(namesOf(library.others())).toEqual(wanted)
    expect(namesOf(library.reopen().others())).toEqual(wanted)
    expect(library.state().entries.every((entry) => Number.isFinite(entry.order))).toBe(true)
  })

  it('keeps favourites apart however the rest are arranged, and changes nothing else of a moved row', async () => {
    await createEach(['a', 'b', 'c'])
    const [starred] = library.state().entries
    library.toggleFavorite(starred?.id ?? '')
    const moved = library.others()[0]?.id ?? ''
    library.reorder('listed', 0, 2)
    expect(library.favorites()).toHaveLength(1)
    expect(library.others().every((entry) => !entry.favorite)).toBe(true)
    expect(library.entry(moved)).toMatchObject({ favorite: false, tags: [] })
  })

  it('shows entries that predate ordering where they always were', async () => {
    await createEach(['a', 'b', 'c'])
    const shown = namesOf(library.others())
    for (const entry of library.state().entries) library.alter(entry.id, { order: undefined })
    expect(namesOf(library.others())).toEqual(shown)
  })

  it('leads the group with a snippet just created, and ignores a group it does not own', async () => {
    await createEach(['a', 'b'])
    library.reorder('listed', 0, 2)
    await library.create({ name: 'fresh', content: 'x' })
    expect(library.others()[0]?.name).toBe('Fresh')
    const before = namesOf(library.others())
    library.reorder('nonsense', 0, 2)
    expect(namesOf(library.others())).toEqual(before)
  })
})

describe('a secret snippet', () => {
  it('is flagged, with its content kept exactly as given', async () => {
    const id = await library.create({ name: 'key', content: 'sk-live-DEADBEEF', isSecret: true })
    expect(library.entry(id).secret).toBe(true)
    expect(await library.load(id)).toBe('sk-live-DEADBEEF')
  })

  it('can be turned on and off by an edit, with the box bound as it was', async () => {
    const id = await library.create({ name: 'token', content: 'abc' })
    const salt = library.entry(id).aadSalt
    await library.update(id, { name: 'token', content: 'abc', isSecret: true })
    expect(library.entry(id).secret).toBe(true)
    await library.update(id, { name: 'token', content: 'abc' })
    expect(library.entry(id).secret).toBe(true)
    await library.update(id, { name: 'token', content: 'abc', isSecret: false })
    expect(library.entry(id)).toMatchObject({ secret: false, aadSalt: salt })
  })

  it('is marked and unmarked from its row, sealed again under the flag, and that is kept', async () => {
    const id = await library.create({ name: 'key', content: 'sk-1' })
    const { ['data']: sealedBefore, updatedAt } = library.entry(id)
    await library.setSecret(id, true)
    expect(library.entry(id)).toMatchObject({ secret: true, updatedAt })
    expect(library.entry(id).data).not.toBe(sealedBefore)
    const fresh = library.reopen()
    expect(fresh.entry(id).secret).toBe(true)
    await fresh.setSecret(id, false)
    expect(fresh.reopen().entry(id).secret).toBe(false)
    await expect(fresh.setSecret('no-such-id', true)).resolves.toBeUndefined()
  })
})

describe("a row's colour", () => {
  it('is absent on a new snippet, set by name, and kept', async () => {
    const id = await library.create({ name: 'query', content: 'SELECT 1', language: 'sql' })
    expect('color' in library.entry(id)).toBe(false)
    library.setColor(id, 'blue')
    expect(library.reopen().entry(id).color).toBe('blue')
  })

  it('is removed by clearing it, and never kept as a none', async () => {
    const id = await library.create({ name: 'query', content: 'SELECT 1' })
    library.setColor(id, 'green')
    library.setColor(id, null)
    expect('color' in library.entry(id)).toBe(false)
    expect(library.keptText()).not.toContain('green')
  })

  it('is refused when it is not in the palette, or for a snippet that is not there', async () => {
    const id = await library.create({ name: 'query', content: 'SELECT 1' })
    library.setColor(id, 'puce')
    expect('color' in library.entry(id)).toBe(false)
    library.setColor(id, 'blue')
    library.setColor(id, '#e9687e')
    expect(library.entry(id).color).toBe('blue')
    expect(() => {
      library.setColor('no-such-id', 'rose')
    }).not.toThrow()
  })

  it('leaves the content and its history as they were', async () => {
    const id = await library.create({ name: 'query', content: 'SELECT 1' })
    const before = library.entry(id)
    library.setColor(id, 'teal')
    expect(library.entry(id)).toMatchObject({ ['data']: before.data, iv: before.iv })
    expect(library.entry(id).history ?? []).toEqual(before.history ?? [])
    expect(await library.load(id)).toBe('SELECT 1')
  })
})
