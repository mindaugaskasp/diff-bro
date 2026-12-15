import { describe, expect, it } from 'vitest'
import {
  MAX_TAGS,
  MAX_TAG_DEPTH,
  TAG_PALETTE,
  type TagNode,
  buildTagTree,
  cleanTag,
  effectiveLanguage,
  hasMatchingTag,
  isSameTagSet,
  isTagTooDeep,
  nextColor,
  nextRank,
  ownTags,
  scopeOptions,
  tagPath,
  toggledTags
} from './rulesSubject'

const row = (id: string, tags: string[] = [], isFavorite = false): Record<string, unknown> => ({
  id,
  tags,
  favorite: isFavorite
})
const ids = (rows: readonly Readonly<Record<string, unknown>>[]): unknown[] =>
  rows.map((listed) => listed['id'])

function nodeAt(sections: readonly TagNode[], path: string): TagNode | undefined {
  let nodes = sections
  let node: TagNode | undefined
  for (const part of path.split('/')) {
    node = nodes.find((candidate) => candidate.label === part)
    nodes = node?.children ?? []
  }
  return node
}

describe('a tag, as it is kept', () => {
  it('is trimmed, lower-cased and cut at forty characters', () => {
    expect(cleanTag('  Ops/K8s ')).toBe('ops/k8s')
    expect(cleanTag('x'.repeat(50))).toBe('x'.repeat(40))
    expect(cleanTag(null)).toBe('')
    expect(cleanTag(undefined)).toBe('')
    expect(cleanTag(42)).toBe('42')
  })

  it('never ends in a separator, typed or made by the cut', () => {
    expect(cleanTag('infra/prod/')).toBe('infra/prod')
    expect(cleanTag(`${'x'.repeat(39)}/more`)).toBe('x'.repeat(39))
    expect(cleanTag(`${'x'.repeat(38)} /more`)).toBe('x'.repeat(38))
    expect(cleanTag('/')).toBe('')
    expect(cleanTag('a/ /')).toBe('a')
  })

  it('caps an entry at twenty, and the palette holds twenty distinct colours', () => {
    expect(MAX_TAGS).toBe(20)
    expect(TAG_PALETTE).toHaveLength(20)
    expect(new Set(TAG_PALETTE).size).toBe(20)
    expect(TAG_PALETTE.every((color) => /^#[0-9a-f]{6}$/u.test(color))).toBe(true)
  })

  it('is the same set whatever the order, and not when one is gained or lost', () => {
    expect(isSameTagSet(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(isSameTagSet(['a'], ['a', 'b'])).toBe(false)
    expect(isSameTagSet(['a', 'b'], ['a', 'c'])).toBe(false)
    expect(isSameTagSet([], [])).toBe(true)
  })
})

describe('the registry of tags', () => {
  it('gives a new tag the first colour no tag has yet', () => {
    expect(nextColor({})).toBe(TAG_PALETTE[0])
    expect(nextColor({ ops: { color: TAG_PALETTE[0], rank: 1 } })).toBe(TAG_PALETTE[1])
    expect(nextColor({ ops: { color: TAG_PALETTE[1], rank: 1 } })).toBe(TAG_PALETTE[0])
  })

  it('cycles by how many tags there are once every colour is taken', () => {
    const full = Object.fromEntries(
      TAG_PALETTE.map((color, rank) => [`tag${rank.toString()}`, { color, rank }])
    )
    expect(nextColor(full)).toBe(TAG_PALETTE[0])
    expect(nextColor({ ...full, extra: { color: TAG_PALETTE[3], rank: 21 } })).toBe(TAG_PALETTE[1])
  })

  it('ranks the next tag one above the highest rank kept', () => {
    expect(nextRank({})).toBe(1)
    expect(nextRank({ ops: { rank: 4 }, sql: { rank: 9 } })).toBe(10)
  })
})

describe("an entry's language and its own tags", () => {
  it('is the language asked for, or what was detected when none or auto was', () => {
    expect(effectiveLanguage('sql', 'json')).toBe('sql')
    expect(effectiveLanguage('auto', 'json')).toBe('json')
    expect(effectiveLanguage(undefined, 'json')).toBe('json')
    expect(effectiveLanguage('', 'json')).toBe('json')
  })

  it('leaves the automatic format tag out of the tags that are the person’s', () => {
    expect(ownTags({ tags: ['ops', 'sql'], language: 'sql' })).toEqual(['ops'])
    expect(ownTags({ tags: ['ops', 'json'], language: 'auto', detected: 'json' })).toEqual(['ops'])
    expect(ownTags({ tags: ['ops', 'json'], language: 'sql', detected: 'json' })).toEqual([
      'ops',
      'json'
    ])
    expect(ownTags({ language: 'sql' })).toEqual([])
  })
})

describe('a tag as a path', () => {
  it('splits a written path and drops empty or padded parts', () => {
    expect(tagPath('ops/k8s/prod')).toEqual(['ops', 'k8s', 'prod'])
    expect(tagPath(' ops / k8s/ ')).toEqual(['ops', 'k8s'])
    expect(tagPath(7)).toEqual(['7'])
  })

  it('allows three levels and refuses a fourth', () => {
    expect(MAX_TAG_DEPTH).toBe(3)
    expect(isTagTooDeep('ops/k8s/prod')).toBe(false)
    expect(isTagTooDeep('ops/k8s/prod/eu')).toBe(true)
  })
})

const notFormat = (entry: Readonly<Record<string, unknown>>): string[] => {
  const tags: unknown = entry['tags']
  const isOwn = (tag: unknown): tag is string => typeof tag === 'string' && tag !== entry['lang']
  return Array.isArray(tags) ? tags.filter(isOwn) : []
}

describe('the tag tree', () => {
  const items = [
    row('restart', ['ops/k8s/prod']),
    row('tail', ['ops/k8s']),
    row('vacuum', ['data/prod', 'ops/k8s/prod']),
    row('loose'),
    row('star', ['ops'], true)
  ]
  const tree = buildTagTree(items)

  it('nests sections by path, in name order', () => {
    expect(tree.sections.map((section) => section.label)).toEqual(['data', 'ops'])
    expect(nodeAt(tree.sections, 'ops')?.children.map((node) => node.path)).toEqual(['ops/k8s'])
    expect(nodeAt(tree.sections, 'ops/k8s')?.children.map((node) => node.path)).toEqual([
      'ops/k8s/prod'
    ])
  })

  it('lists an item under every tag it carries', () => {
    expect(ids(nodeAt(tree.sections, 'ops/k8s/prod')?.items ?? [])).toEqual(['restart', 'vacuum'])
    expect(ids(nodeAt(tree.sections, 'data/prod')?.items ?? [])).toEqual(['vacuum'])
  })

  it('lists an item once under a tag it carries twice', () => {
    const twice = buildTagTree([row('twice', ['ops', 'ops'])])
    expect(ids(twice.sections[0]?.items ?? [])).toEqual(['twice'])
  })

  it('counts everything inside a section once, whatever depth it sits at', () => {
    expect(nodeAt(tree.sections, 'data')?.count).toBe(1)
    expect(nodeAt(tree.sections, 'ops')?.count).toBe(3)
    expect(nodeAt(tree.sections, 'ops/k8s')?.count).toBe(3)
  })

  it('keeps starred items in favourites only, and untagged ones in untagged', () => {
    expect(ids(tree.favorites)).toEqual(['star'])
    expect(ids(tree.untagged)).toEqual(['loose'])
    expect(nodeAt(tree.sections, 'ops')?.items).toEqual([])
  })

  it('takes an item with no tags field, or only blank tags, as untagged', () => {
    const loose = buildTagTree([{ id: 'none' }, row('blank', [' / '])])
    expect(ids(loose.untagged)).toEqual(['none', 'blank'])
    expect(loose.sections).toEqual([])
  })

  it('shows only the scoped branch, the way down to it included', () => {
    const scoped = buildTagTree(items, { within: 'ops/k8s' })
    expect(scoped.sections.map((node) => node.path)).toEqual(['ops'])
    expect(ids(nodeAt(scoped.sections, 'ops/k8s')?.items ?? [])).toEqual(['tail'])
    expect(ids(nodeAt(scoped.sections, 'ops/k8s/prod')?.items ?? [])).toEqual(['restart', 'vacuum'])
    expect(scoped.untagged).toEqual([])
  })

  it('does not take a tag that only starts like the scope as inside it', () => {
    const scoped = buildTagTree([row('other', ['opsx']), row('own', ['ops'])], { within: 'ops' })
    expect(scoped.sections.map((node) => node.path)).toEqual(['ops'])
  })

  it('places an item only by the tags it is told are its own', () => {
    const placed = buildTagTree(
      [
        { id: 'query', tags: ['ops', 'sql'], lang: 'sql' },
        { id: 'chart', tags: ['mermaid'], lang: 'mermaid' }
      ],
      { tagsOf: notFormat }
    )
    expect(placed.sections.map((node) => node.path)).toEqual(['ops'])
    expect(ids(placed.untagged)).toEqual(['chart'])
    const scoped = buildTagTree([{ id: 'page', tags: ['php'], lang: 'php' }], {
      within: 'php',
      tagsOf: notFormat
    })
    expect(ids(nodeAt(scoped.sections, 'php')?.items ?? [])).toEqual(['page'])
  })

  it('places a tag deeper than three levels at its third', () => {
    const deep = buildTagTree([row('deep', ['a/b/c/d'])])
    const third = nodeAt(deep.sections, 'a/b/c')
    expect(third?.path).toBe('a/b/c')
    expect(third?.children).toEqual([])
    expect(ids(third?.items ?? [])).toEqual(['deep'])
  })
})

describe('the tag tree, nested', () => {
  const items = [
    row('scale', ['prod', 'kubernetes']),
    row('restart', ['kubernetes']),
    row('vacuum', ['data/prod', 'ops/k8s/prod']),
    row('rollout', ['ops/k8s', 'ops/k8s/prod'])
  ]
  const tree = buildTagTree(items, { isNested: true })

  it('lists an item with several tags once, under its tags nested in name order', () => {
    expect(ids(nodeAt(tree.sections, 'kubernetes')?.items ?? [])).toEqual(['restart'])
    expect(ids(nodeAt(tree.sections, 'kubernetes/prod')?.items ?? [])).toEqual(['scale'])
    expect(nodeAt(tree.sections, 'prod')).toBeUndefined()
  })

  it('nests whole tag paths, deeper than one tag may be written', () => {
    expect(ids(nodeAt(tree.sections, 'data/prod/ops/k8s/prod')?.items ?? [])).toEqual(['vacuum'])
    expect(ids(nodeAt(tree.sections, 'ops/k8s/prod')?.items ?? [])).toEqual(['rollout'])
  })

  it('adds no level for a tag that is a parent of another of the same item', () => {
    expect(ids(nodeAt(tree.sections, 'ops/k8s')?.items ?? [])).toEqual([])
  })

  it('is off unless asked for', () => {
    expect(buildTagTree(items).sections.map((section) => section.label)).toContain('prod')
  })
})

describe('what # in the search box offers', () => {
  const tags = ['ops/k8s/prod', 'ops/nginx', 'data/prod']

  it('offers every tag and every parent of one, in path order', () => {
    expect(scopeOptions(tags, '')).toEqual([
      'data',
      'data/prod',
      'ops',
      'ops/k8s',
      'ops/k8s/prod',
      'ops/nginx'
    ])
  })

  it('narrows to the paths containing what was typed, whatever its case or padding', () => {
    expect(scopeOptions(tags, 'k8')).toEqual(['ops/k8s', 'ops/k8s/prod'])
    expect(scopeOptions(tags, ' PROD ')).toEqual(['data/prod', 'ops/k8s/prod'])
  })

  it('offers a tag deeper than three levels down to its third', () => {
    expect(scopeOptions(['a/b/c/d'], '')).toEqual(['a', 'a/b', 'a/b/c'])
  })
})

describe('the tag filter', () => {
  it('matches a row tagged anywhere under the scoped path', () => {
    expect(hasMatchingTag(['ops/k8s/prod'], ['ops'])).toBe(true)
    expect(hasMatchingTag(['ops/k8s/prod'], ['ops/k8s'])).toBe(true)
    expect(hasMatchingTag(['ops/k8s'], ['ops/k8s/prod'])).toBe(false)
    expect(hasMatchingTag(['opsx'], ['ops'])).toBe(false)
  })

  it('lets everything through when nothing is selected', () => {
    expect(hasMatchingTag(['a'], [])).toBe(true)
    expect(hasMatchingTag([], undefined)).toBe(true)
  })

  it('keeps a row carrying any selected tag', () => {
    expect(hasMatchingTag(['json', 'work'], ['json'])).toBe(true)
    expect(hasMatchingTag(['json'], ['json', 'work'])).toBe(true)
    expect(hasMatchingTag(['other'], ['json', 'work'])).toBe(false)
  })

  it('leaves out a row with no tags once any tag is selected', () => {
    expect(hasMatchingTag([], ['json'])).toBe(false)
    expect(hasMatchingTag(undefined, ['json'])).toBe(false)
  })

  it('adds a tag that is not selected and removes one that is, in a new selection', () => {
    const before = ['json']
    expect(toggledTags([], 'json')).toEqual(['json'])
    expect(toggledTags(before, 'work')).toEqual(['json', 'work'])
    expect(toggledTags(['json', 'work'], 'json')).toEqual(['work'])
    expect(toggledTags(undefined, 'json')).toEqual(['json'])
    expect(before).toEqual(['json'])
  })
})
