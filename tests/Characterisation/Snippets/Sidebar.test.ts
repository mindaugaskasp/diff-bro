import { beforeEach, describe, expect, it } from 'vitest'
import { TAG_PALETTE } from './rulesSubject'
import { DEFAULT_TAG, type Scene, openScene, openScopeSearch } from './sceneSubject'

const TAGS = ['ops/k8s/prod', 'ops/nginx', 'data/prod']

let scene: Scene

beforeEach(() => {
  scene = openScene()
})

async function seedLibrary(): Promise<void> {
  const { library } = scene
  await library.create({ name: 'restart api', content: 'x', language: 'plaintext', tags: ['ops'] })
  await library.create({ name: 'query users', content: 'x', language: 'plaintext', tags: ['db'] })
  await library.create({ name: 'loose note', content: 'x', language: 'plaintext' })
  const starred = await library.create({
    name: 'starred query',
    content: 'x',
    language: 'plaintext',
    tags: ['db', 'ops']
  })
  library.toggleFavorite(starred)
}

describe("the snippets sidebar's filters", () => {
  it('show everything, starred apart, while nothing is typed or picked', async () => {
    await seedLibrary()
    const filters = scene.filters()
    expect(filters.isFiltering()).toBe(false)
    expect(filters.favorites()).toEqual(['Starred query'])
    expect(filters.others().toSorted()).toEqual(['Loose note', 'Query users', 'Restart api'])
    expect(filters.hasVisible()).toBe(true)
  })

  it('find by name or by tag, whatever the case and padding of what was typed', async () => {
    await seedLibrary()
    const filters = scene.filters()
    filters.query('  QUERY ')
    expect(filters.isFiltering()).toBe(true)
    expect(filters.favorites()).toEqual(['Starred query'])
    expect(filters.others()).toEqual(['Query users'])
    filters.query('ops')
    expect(filters.others()).toEqual(['Restart api'])
    filters.query('   ')
    expect(filters.isFiltering()).toBe(false)
  })

  it('find the untagged by the word default', async () => {
    await seedLibrary()
    const filters = scene.filters()
    filters.query('defa')
    expect(filters.others()).toEqual(['Loose note'])
    expect(filters.favorites()).toEqual([])
  })

  it('keep a snippet carrying any picked tag, and the untagged for the default chip', async () => {
    await seedLibrary()
    const filters = scene.filters()
    filters.toggleTag('ops')
    expect(filters.others()).toEqual(['Restart api'])
    filters.toggleTag('db')
    expect(filters.others().toSorted()).toEqual(['Query users', 'Restart api'])
    filters.toggleTag('ops')
    filters.toggleTag('db')
    filters.toggleTag(DEFAULT_TAG)
    expect(filters.activeTags()).toEqual([DEFAULT_TAG])
    expect(filters.others()).toEqual(['Loose note'])
    expect(filters.favorites()).toEqual([])
  })

  it('compose what was typed with what was picked, and say when nothing is left', async () => {
    await seedLibrary()
    const filters = scene.filters()
    filters.toggleTag('db')
    filters.query('starred')
    expect(filters.others()).toEqual([])
    expect(filters.favorites()).toEqual(['Starred query'])
    filters.query('nothing like it')
    expect(filters.hasVisible()).toBe(false)
    filters.clear()
    expect(filters.query()).toBe('')
    expect(filters.activeTags()).toEqual([])
    expect(filters.hasVisible()).toBe(true)
  })

  it('move a picked tag to the front of the recent ones, but not when it is unpicked', async () => {
    await seedLibrary()
    const filters = scene.filters()
    const rankOf = (tag: string): number => scene.library.state().tags[tag]?.rank ?? 0
    const before = rankOf('ops')
    filters.toggleTag('ops')
    const picked = rankOf('ops')
    expect(picked).toBeGreaterThan(before)
    filters.toggleTag('ops')
    filters.toggleTag(DEFAULT_TAG)
    expect(rankOf('ops')).toBe(picked)
  })

  it('offer a chip for the untagged first, then one for each tag in use, most recent first', async () => {
    await seedLibrary()
    expect(scene.filters().chips()).toEqual([
      { name: DEFAULT_TAG, label: 'Default', color: null, count: 1 },
      { name: 'ops', label: 'ops', color: TAG_PALETTE[0], count: 2 },
      { name: 'db', label: 'db', color: TAG_PALETTE[1], count: 2 }
    ])
  })
})

describe('the one tag filter across the sidebar', () => {
  it('lists every tag of the diffs and the snippets, the most used first, each in its colour', async () => {
    await seedLibrary()
    scene.desk.diffTags = [['ops', 'release'], ['ops']]
    expect(scene.sidebarTags().all()).toEqual([
      { name: 'ops', color: TAG_PALETTE[0], count: 4 },
      { name: 'db', color: TAG_PALETTE[1], count: 2 },
      { name: 'release', color: 'var(--text-dim)', count: 1 }
    ])
  })

  it('names the tags one list carries, for the search box to scope by', async () => {
    await seedLibrary()
    scene.desk.diffTags = [['release'], ['release', 'ops']]
    const tags = scene.sidebarTags()
    expect(tags.namesIn('snippets').toSorted()).toEqual(['db', 'ops'])
    expect(tags.namesIn('diffs')).toEqual(['release', 'ops'])
  })

  it('counts the rows of one list under each scope the search box offers', async () => {
    await seedLibrary()
    scene.desk.diffTags = [['release'], ['release/v2', 'ops']]
    const tags = scene.sidebarTags()
    expect(Object.fromEntries(tags.countsIn('diffs'))).toEqual({
      release: 2,
      'release/v2': 1,
      ops: 1
    })
    expect([...tags.countsIn('snippets').keys()].toSorted()).toEqual(['db', 'ops'])
  })

  it('picks a tag into the filter, picks it out again, and clears it', () => {
    scene.desk.sidebarTags = ['ops']
    const tags = scene.sidebarTags()
    expect(tags.activeTags()).toEqual(['ops'])
    tags.pick('db')
    expect(scene.desk.sidebarTags).toEqual(['ops', 'db'])
    tags.pick('ops')
    expect(scene.desk.sidebarTags).toEqual(['db'])
    tags.clear()
    expect(scene.desk.sidebarTags).toEqual([])
  })
})

describe("the search box's tag scopes", () => {
  it('lists every scope once the query starts with #, narrowed by what follows it', () => {
    const search = openScopeSearch(TAGS)
    expect(search.options()).toEqual([])
    search.query('#')
    expect(search.options()).toHaveLength(6)
    search.query('#k8')
    expect(search.options()).toEqual(['ops/k8s', 'ops/k8s/prod'])
  })

  it('lists them for a plain query too while the box is open and has no scope yet', () => {
    const search = openScopeSearch(TAGS)
    search.query('nginx')
    expect(search.options()).toEqual([])
    search.openList()
    expect(search.options()).toEqual(['ops/nginx'])
    search.scope('data')
    expect(search.options()).toEqual([])
    search.scope('')
    search.closeList()
    expect(search.options()).toEqual([])
  })

  it('turns a picked scope into the chip: the query empties and the list closes', () => {
    const search = openScopeSearch(TAGS)
    search.openList()
    search.query('#ops')
    search.pick('ops/nginx')
    expect(search.scope()).toBe('ops/nginx')
    expect(search.query()).toBe('')
    expect(search.options()).toEqual([])
  })

  it('starts a scope search from the button', () => {
    const search = openScopeSearch(TAGS)
    search.startHash()
    expect(search.query()).toBe('#')
  })

  it('steps through the scopes with the arrows, stopping at both ends, and picks with Enter', async () => {
    const search = openScopeSearch(TAGS)
    search.query('#ops')
    expect(search.isKeyTaken('ArrowUp')).toBe(true)
    expect(search.cursor()).toBe(0)
    for (let press = 0; press < 5; press += 1) search.isKeyTaken('ArrowDown')
    expect(search.cursor()).toBe(3)
    search.isKeyTaken('ArrowUp')
    expect(search.cursor()).toBe(2)
    expect(search.isKeyTaken('Enter')).toBe(true)
    expect(search.scope()).toBe('ops/k8s/prod')
    await search.untilSettled()
    expect(search.cursor()).toBe(0)
  })

  it('goes back to the first scope whenever the list changes', async () => {
    const search = openScopeSearch(TAGS)
    search.query('#')
    search.isKeyTaken('ArrowDown')
    search.isKeyTaken('ArrowDown')
    search.query('#pro')
    await search.untilSettled()
    expect(search.cursor()).toBe(0)
  })

  it('empties a # query on Escape, and only closes the list for a plain one', () => {
    const search = openScopeSearch(TAGS)
    search.query('#ops')
    expect(search.isKeyTaken('Escape')).toBe(true)
    expect(search.query()).toBe('')
    search.openList()
    search.query('ng')
    expect(search.isKeyTaken('Escape')).toBe(true)
    expect(search.query()).toBe('ng')
    expect(search.options()).toEqual([])
  })

  it('leaves every other key, and the arrows while nothing is listed, to the box', () => {
    const search = openScopeSearch(TAGS)
    expect(search.isKeyTaken('ArrowDown')).toBe(false)
    expect(search.isKeyTaken('Enter')).toBe(false)
    search.query('#zzz')
    expect(search.isKeyTaken('Enter')).toBe(true)
    expect(search.scope()).toBe('')
    expect(search.isKeyTaken('a')).toBe(false)
  })

  it('drops the scope on Backspace in an empty box, and not while something is typed', () => {
    const search = openScopeSearch(TAGS)
    search.scope('ops')
    search.query('x')
    expect(search.isKeyTaken('Backspace')).toBe(false)
    expect(search.scope()).toBe('ops')
    search.query('')
    expect(search.isKeyTaken('Backspace')).toBe(true)
    expect(search.scope()).toBe('')
    expect(search.isKeyTaken('Backspace')).toBe(false)
  })
})
