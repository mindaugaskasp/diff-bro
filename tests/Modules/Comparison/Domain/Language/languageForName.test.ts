import { describe, expect, it } from 'vitest'
import { languageForName } from '../../../../../src/Modules/Comparison/Domain/Language/languageForName'

describe('the language a file name names', () => {
  it('is none for an extension that is a word every map inherits', () => {
    const names = ['a.constructor', 'b.toString', 'c.__proto__', 'd.hasOwnProperty']
    expect(names.map(languageForName)).toEqual([undefined, undefined, undefined, undefined])
  })
})
