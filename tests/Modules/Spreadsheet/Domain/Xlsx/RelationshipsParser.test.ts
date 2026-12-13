import { describe, expect, it } from 'vitest'
import { RelationshipsParser } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/RelationshipsParser'
import { send } from './xmlEvents'

describe('RelationshipsParser', () => {
  it('resolves a target against xl/, or from the package root', () => {
    const parser = new RelationshipsParser()
    send(parser, 'Relationship', { Id: 'rId1', Target: 'worksheets/sheet1.xml' })
    send(parser, 'Relationship', { Id: 'rId2', Target: '/xl/worksheets/sheet2.xml' })
    expect(parser.partFor('rId1')).toBe('xl/worksheets/sheet1.xml')
    expect(parser.partFor('rId2')).toBe('xl/worksheets/sheet2.xml')
    expect(parser.partFor('rId9')).toBeUndefined()
  })

  it('ignores another element, and a relationship missing its id or target', () => {
    const parser = new RelationshipsParser()
    send(parser, 'Other', { Id: 'rId1', Target: 'a.xml' })
    send(parser, 'Relationship', { Id: 'rId2' })
    send(parser, 'Relationship', { Target: 'b.xml' })
    send(parser, 'Relationship', { Id: 'rId3', Target: 'kept.xml' })
    send(parser, 'Relationship', { Id: 'rId3' })
    expect(parser.partFor('rId1')).toBeUndefined()
    expect(parser.partFor('rId2')).toBeUndefined()
    expect(parser.partFor('rId3')).toBe('xl/kept.xml')
  })

  it('keeps a hostile id out of every prototype', () => {
    const parser = new RelationshipsParser()
    send(parser, 'Relationship', { Id: '__proto__', Target: 'worksheets/sheet1.xml' })
    expect(parser.partFor('__proto__')).toBe('xl/worksheets/sheet1.xml')
    expect(parser.partFor('constructor')).toBeUndefined()
  })
})
