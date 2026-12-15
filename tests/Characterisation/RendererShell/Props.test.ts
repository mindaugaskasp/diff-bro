import { describe, expect, it } from 'vitest'
import { arrayOfShape, shapeCheck } from './helpersSubject'

describe('shapeCheck', () => {
  const isEntry = shapeCheck('id', 'name')

  it('rejects what is not an object', () => {
    for (const candidate of [null, undefined, 'nope', 7, true, 0, '']) {
      expect(isEntry(candidate)).toBe(false)
    }
  })

  it('rejects an object missing a declared field', () => {
    expect(isEntry({ id: '1' })).toBe(false)
    expect(isEntry({})).toBe(false)
  })

  it('checks presence, not what the field holds', () => {
    expect(isEntry({ id: '1', name: undefined })).toBe(true)
  })

  it('accepts an object carrying every declared field, and more', () => {
    expect(isEntry({ id: '1', name: 'x' })).toBe(true)
    expect(isEntry({ id: '1', name: 'x', extra: true })).toBe(true)
  })

  it('accepts an array or a function as an object with the fields', () => {
    expect(shapeCheck('length')([])).toBe(true)
    expect(shapeCheck()(() => undefined)).toBe(false)
  })

  it('accepts any object when it declares no field', () => {
    expect(shapeCheck()({})).toBe(true)
  })

  it('reads an inherited field as present', () => {
    expect(shapeCheck('toString')({})).toBe(true)
  })
})

describe('arrayOfShape', () => {
  const isChips = arrayOfShape('name', 'count')

  it('rejects anything that is not an array', () => {
    expect(isChips({ name: 'a', count: 1 })).toBe(false)
    expect(isChips(null)).toBe(false)
    expect(isChips('ab')).toBe(false)
  })

  it('rejects an array with one entry of the wrong shape', () => {
    expect(isChips([{ name: 'a', count: 1 }, { name: 'b' }])).toBe(false)
    expect(isChips([null])).toBe(false)
  })

  it('accepts an empty array, and one whose every entry has the shape', () => {
    expect(isChips([])).toBe(true)
    expect(isChips([{ name: 'a', count: 1 }])).toBe(true)
    expect(
      isChips([
        { name: 'a', count: 1 },
        { name: 'b', count: 2 }
      ])
    ).toBe(true)
  })
})
