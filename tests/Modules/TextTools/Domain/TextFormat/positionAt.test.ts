import { describe, expect, it } from 'vitest'
import { positionAt } from '../../../../../src/Modules/TextTools/Domain/TextFormat/positionAt'

describe('positionAt', () => {
  it.each([
    ['abc', 0, { line: 1, column: 1 }],
    ['abc', 2, { line: 1, column: 3 }],
    ['ab\ncd', 3, { line: 2, column: 1 }],
    ['ab\ncd', 5, { line: 2, column: 3 }],
    ['\n\n', 2, { line: 3, column: 1 }]
  ])('places offset %j of %j', (content, offset, place) => {
    expect(positionAt(content, offset)).toEqual(place)
  })
})
