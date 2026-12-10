import { describe, expect, it } from 'vitest'
import { nameSegments } from '../../../eslint-rules/support/nameSegments.ts'

describe('nameSegments', () => {
  it.each([
    ['selectedEntry', ['selected', 'entry']],
    ['XMLHttpRequest', ['xml', 'http', 'request']],
    ['MAX_KEEP_HOURS', ['max', 'keep', 'hours']],
    ['row2Cell', ['row2', 'cell']],
    ['metadata', ['metadata']],
    ['config.backup', ['config', 'backup']],
    ['$refs', ['refs']]
  ])('splits %s', (name, segments) => {
    expect(nameSegments(name)).toEqual(segments)
  })
})
