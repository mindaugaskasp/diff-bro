import { describe, expect, it } from 'vitest'
import { replacedOutput } from '../../../../../src/Modules/TextTools/Domain/Regex/replacedOutput'

describe('replacedOutput', () => {
  it('replaces every match, with the groups the replacement names', () => {
    expect(replacedOutput({ pattern: '(\\w)@' }, 'a@ b@', '$1!')).toBe('a! b!')
  })

  it('answers nothing for a pattern that does not compile', () => {
    expect(replacedOutput({ pattern: '(' }, 'a', 'b')).toBe('')
  })
})
