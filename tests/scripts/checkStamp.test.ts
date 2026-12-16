import { describe, expect, it } from 'vitest'
import { isStampCovering, pushedCommits } from '../../scripts/lib/checkStamp.ts'

const ZERO = '0'.repeat(40)

describe('pushedCommits', () => {
  it('reads the local commit of every ref git hands the hook', () => {
    const stdin = [
      `refs/heads/a 1111111111111111111111111111111111111111 refs/heads/a ${ZERO}`,
      'refs/heads/b 2222222222222222222222222222222222222222 refs/heads/b 3333333333333333333333333333333333333333',
      ''
    ].join('\n')
    expect(pushedCommits(stdin)).toEqual([
      '1111111111111111111111111111111111111111',
      '2222222222222222222222222222222222222222'
    ])
  })

  it('skips a deletion, whose local side is all zeros, and anything that is not a ref line', () => {
    expect(pushedCommits(`(delete) ${ZERO} refs/heads/gone abc\nnoise\n`)).toEqual([])
  })
})

describe('isStampCovering', () => {
  it('covers a push only when every pushed tree is the one npm run check passed on', () => {
    expect(isStampCovering('t1', ['t1', 't1'])).toBe(true)
    expect(isStampCovering('t1', ['t1', 't2'])).toBe(false)
  })

  it('covers nothing without a stamp or without a pushed tree', () => {
    expect(isStampCovering(null, ['t1'])).toBe(false)
    expect(isStampCovering('t1', [])).toBe(false)
  })
})
