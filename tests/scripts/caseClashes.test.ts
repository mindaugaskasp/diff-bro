import { describe, expect, it } from 'vitest'
import { caseClashes } from '../../scripts/lib/caseClashes.mjs'

describe('caseClashes', () => {
  it('groups the paths that differ only in letter case', () => {
    const files = [
      'src/Domain/ComparableCell.ts',
      'src/Domain/comparableCell.ts',
      'src/Domain/cellText.ts',
      'src/shared/a.js',
      'src/Shared/a.js',
      'src/SHARED/A.js'
    ]
    expect(caseClashes(files)).toEqual([
      ['src/Domain/ComparableCell.ts', 'src/Domain/comparableCell.ts'],
      ['src/shared/a.js', 'src/Shared/a.js', 'src/SHARED/A.js']
    ])
  })

  it('answers nothing for distinct paths', () => {
    expect(caseClashes(['a/b.ts', 'a/c.ts', 'b/b.ts'])).toEqual([])
    expect(caseClashes([])).toEqual([])
  })
})
