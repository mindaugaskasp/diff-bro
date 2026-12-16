import { describe, expect, it } from 'vitest'
import { knipFindingKeys } from '../../scripts/lib/knipFindings.ts'

describe('knipFindingKeys', () => {
  it('keys a finding by kind, file and name, without its position', () => {
    const report = {
      issues: [{ file: 'src/main/kdf.js', exports: [{ name: 'SCRYPT_KEYLEN', line: 10, col: 14 }] }]
    }
    expect(knipFindingKeys(report)).toEqual(['exports src/main/kdf.js SCRYPT_KEYLEN'])
  })

  it('keys an unused file by its own path', () => {
    const report = { issues: [{ file: 'src/lost.js', files: [{ name: 'src/lost.js' }] }] }
    expect(knipFindingKeys(report)).toEqual(['files src/lost.js src/lost.js'])
  })

  it('joins the names of a duplicate export', () => {
    const report = {
      issues: [{ file: 'src/themes.js', duplicates: [[{ name: 'SYSTEM' }, { name: 'DEFAULT' }]] }]
    }
    expect(knipFindingKeys(report)).toEqual(['duplicates src/themes.js SYSTEM|DEFAULT'])
  })

  it('reads every kind in one record and sorts the keys', () => {
    const report = {
      issues: [
        { file: 'package.json', dependencies: [{ name: 'zod' }], devDependencies: [], exports: [] },
        { file: 'a.js', unlisted: [{ name: 'left-pad' }] }
      ]
    }
    expect(knipFindingKeys(report)).toEqual([
      'dependencies package.json zod',
      'unlisted a.js left-pad'
    ])
  })

  it('is empty for a clean report', () => {
    expect(knipFindingKeys({ issues: [] })).toEqual([])
  })

  it('keeps a finding it cannot read as a key, so the check still fails on it', () => {
    const report = { issues: [{ file: 'a.ts', exports: [{ symbol: 'odd' }] }] }
    expect(knipFindingKeys(report)).toEqual(['exports a.ts {"symbol":"odd"}'])
  })
})
