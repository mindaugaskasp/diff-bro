import { describe, expect, it } from 'vitest'
import { buildTagTree } from '../../../../../src/Modules/Snippets/Domain/TagTree/buildTagTree'

describe('a tag tree scoped to one tag', () => {
  it('leaves out an entry that carries no tags at all', () => {
    const tagged = { name: 'deploy', tags: ['ops'] }
    const bare = { name: 'scratch', ['favorite']: false }
    const tree = buildTagTree([bare, tagged], { within: 'ops' })
    expect(tree.sections.map((section) => section.items)).toEqual([[tagged]])
    expect(tree.untagged).toEqual([])
  })
})
