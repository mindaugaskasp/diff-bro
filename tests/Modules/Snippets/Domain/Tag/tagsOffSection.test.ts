import { describe, expect, it } from 'vitest'
import { tagsOffSection } from '../../../../../src/Modules/Snippets/Domain/Tag/tagsOffSection'

describe('tagsOffSection', () => {
  it('drops a tag the section header already names', () => {
    expect(tagsOffSection(['backend', 'xml'], 'backend')).toEqual(['xml'])
    expect(tagsOffSection(['analytics/db', 'sql'], 'analytics/db')).toEqual(['sql'])
  })

  it('drops each tag a nested header is built from, and a parent of the path', () => {
    expect(tagsOffSection(['backend', 'xml'], 'backend/xml')).toEqual([])
    expect(tagsOffSection(['ops', 'ops/k8s', 'infra'], 'ops/k8s/prod')).toEqual(['infra'])
  })

  it('keeps a tag that only shares a word with the path', () => {
    expect(tagsOffSection(['ops/vm', 'opsx'], 'ops/k8s')).toEqual(['ops/vm', 'opsx'])
  })

  it('keeps every tag outside a tag section', () => {
    expect(tagsOffSection(['config', 'json'], '★')).toEqual(['config', 'json'])
    expect(tagsOffSection(['config'], '')).toEqual(['config'])
  })
})
