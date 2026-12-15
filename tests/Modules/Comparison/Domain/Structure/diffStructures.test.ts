import { describe, expect, it } from 'vitest'
import { diffStructures } from '../../../../../src/Modules/Comparison/Domain/Structure/diffStructures'

const letters = (count: number): string[] =>
  Array.from({ length: count }, (_unused, place) => `member-${place.toString()}`)

const deepMap = (leaf: number): unknown => ({ a: { b: { c: { d: { e: leaf } } } } })

describe('a long list', () => {
  it('aligns around a member put in past its two hundredth place', () => {
    const left = letters(300)
    const right = [...left.slice(0, 250), 'new', ...left.slice(250)]
    expect(diffStructures(left, right).stats).toEqual({ added: 1, removed: 0, changed: 0 })
  })

  it('tells deep members apart wherever in the list they sit', () => {
    const left = [...letters(198), deepMap(1)]
    const right = [...letters(198), deepMap(2), deepMap(1)]
    expect(diffStructures(left, right).stats).toEqual({ added: 6, removed: 0, changed: 0 })
  })
})

describe('a key named like something every map inherits', () => {
  it('is added or removed like any other key', () => {
    const told = diffStructures({}, JSON.parse('{"toString":1,"__proto__":2,"constructor":3}'))
    expect(told.rows.map((row) => `${row.label}:${row.status}`)).toEqual([
      '__proto__:added',
      'constructor:added',
      'toString:added'
    ])
    expect(diffStructures({ valueOf: 1 }, {}).stats).toEqual({ added: 0, removed: 1, changed: 0 })
  })
})
