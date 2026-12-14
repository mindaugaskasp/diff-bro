import { describe, expect, it } from 'vitest'
import { matchingAlgorithm } from '../../../../../src/Modules/TextTools/Domain/Hash/matchingAlgorithm'

const DIGESTS = { md5: 'abc', sha1: 'def' }

describe('matchingAlgorithm', () => {
  it('checks nothing until something is pasted', () => {
    expect(matchingAlgorithm('  ', DIGESTS)).toEqual({ algorithm: null, isChecked: false })
  })

  it('matches a pasted digest in any case, with a file name after it', () => {
    expect(matchingAlgorithm(' DEF  disk.iso', DIGESTS)).toEqual({
      algorithm: 'sha1',
      isChecked: true
    })
    expect(matchingAlgorithm('ABC')).toEqual({ algorithm: null, isChecked: true })
  })
})
