import { describe, expect, it } from 'vitest'
import { canonicalForm } from '../../../../../src/Modules/Comparison/Domain/Structure/canonicalForm'
import { diffStructures } from '../../../../../src/Modules/Comparison/Domain/Structure/diffStructures'
import { renderLeaf } from '../../../../../src/Modules/Comparison/Domain/Structure/renderLeaf'
import { xmlTree } from '../../../../../src/Modules/Comparison/Domain/Structure/xmlTree'

describe('a leaf JSON has no text for', () => {
  it('is told apart from null, and shown as what it is', () => {
    expect(canonicalForm(undefined)).toBe('undefined')
    expect(canonicalForm([undefined, null])).toBe('[undefined,null]')
    expect(renderLeaf(undefined)).toBe('undefined')
    expect(renderLeaf(null)).toBe('null')
    expect(renderLeaf({})).toBe('')
  })
})

describe('the keys of a branch that is only on one side', () => {
  it('are listed in order, however the document wrote them', () => {
    const told = diffStructures({}, { added: { cherry: 1, apple: 2, banana: 3 } })
    expect(told.rows.map((row) => row.label)).toEqual(['added', 'apple', 'banana', 'cherry'])
  })
})

describe('the attributes of an element', () => {
  it('are keyed in order, however the document wrote them', () => {
    const attrs = [
      ['zeta', '1'],
      ['alpha', '2'],
      ['mid', '3']
    ] as const
    const tree = xmlTree({ name: 'node', attrs, children: [], text: '' })
    expect(JSON.stringify(tree)).toBe('{"@alpha":"2","@mid":"3","@zeta":"1"}')
  })
})
