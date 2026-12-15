import { describe, expect, it } from 'vitest'
import { ageOf } from '../../../../src/Shared/Ui/Row/ageOf'
import { isJustNow } from '../../../../src/Shared/Ui/Row/isJustNow'

describe('isJustNow', () => {
  it('holds for exactly the ages ageOf calls now', () => {
    const now = Date.now()
    for (const back of [0, 30_000, 59_000, 60_000, 61_000, 3_600_000]) {
      expect(isJustNow(now - back), String(back)).toBe(ageOf(now - back) === 'now')
    }
  })
})
