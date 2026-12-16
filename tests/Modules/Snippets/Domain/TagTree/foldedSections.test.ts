import { describe, expect, it } from 'vitest'
import { buildTagTree } from '../../../../../src/Modules/Snippets/Domain/TagTree/buildTagTree'
import { foldedSections } from '../../../../../src/Modules/Snippets/Domain/TagTree/foldedSections'
import type { TagNode } from '../../../../../src/Modules/Snippets/Domain/TagTree/TagTree'

interface Row {
  readonly id: string
  readonly tags: readonly string[]
}

const row = (id: string, tags: readonly string[]): Row => ({ id, tags })
const headers = (nodes: readonly TagNode<Row>[], depth = 0): string[] =>
  nodes.flatMap((node) => [
    `${'  '.repeat(depth)}${node.label}`,
    ...headers(node.children, depth + 1)
  ])

describe('foldedSections', () => {
  it('folds a section with no rows of its own and one child into a path header', () => {
    const sections = foldedSections(buildTagTree([row('query', ['analytics/db'])]).sections)
    expect(headers(sections)).toEqual(['analytics / db'])
    expect(sections[0]?.path).toBe('analytics/db')
    expect(sections[0]?.foldedFrom?.path).toBe('analytics')
    expect(sections[0]?.items.map((listed) => listed.id)).toEqual(['query'])
  })

  it('folds a whole chain of such sections, nested tags included', () => {
    const tree = buildTagTree([row('flags', ['config', 'frontend'])], { isNested: true })
    expect(headers(foldedSections(tree.sections))).toEqual(['config / frontend'])
    const deep = foldedSections(buildTagTree([row('pod', ['ops/k8s/prod'])]).sections)
    expect(headers(deep)).toEqual(['ops / k8s / prod'])
    expect(deep[0]?.foldedFrom?.path).toBe('ops')
  })

  it('keeps a parent that holds rows of its own, or more than one child', () => {
    const own = buildTagTree([row('total', ['backend']), row('fill', ['backend/db'])])
    expect(headers(foldedSections(own.sections))).toEqual(['backend', '  db'])
    const two = buildTagTree([row('a', ['ops/k8s']), row('b', ['ops/vm'])])
    expect(headers(foldedSections(two.sections))).toEqual(['ops', '  k8s', '  vm'])
  })

  it('folds inside a kept parent too', () => {
    const tree = buildTagTree([row('a', ['ops/k8s/prod']), row('b', ['ops/vm'])])
    const folded = foldedSections(tree.sections)
    expect(headers(folded)).toEqual(['ops', '  k8s / prod', '  vm'])
    expect(folded[0]?.foldedFrom).toBeUndefined()
  })
})
