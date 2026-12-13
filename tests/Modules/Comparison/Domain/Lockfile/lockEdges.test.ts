import { describe, expect, it } from 'vitest'
import { lockRow } from '../../../../../src/Modules/Comparison/Domain/Lockfile/lockRow'
import { parseGoSum } from '../../../../../src/Modules/Comparison/Domain/Lockfile/parseGoSum'
import { parsePnpmLock } from '../../../../../src/Modules/Comparison/Domain/Lockfile/parsePnpmLock'
import { parseYarnLock } from '../../../../../src/Modules/Comparison/Domain/Lockfile/parseYarnLock'

describe('a lockfile with nothing to read', () => {
  it('is no lockfile', () => {
    expect(parseGoSum('')).toBeNull()
    expect(parseGoSum('not a module line\n')).toBeNull()
  })

  it('holds no packages where pnpm wrote something other than a map of them', () => {
    expect(parsePnpmLock('', () => ({ packages: 'none' }))?.packages).toEqual([])
    expect(parsePnpmLock('', () => ({ packages: 7 }))?.packages).toEqual([])
    expect(parsePnpmLock('', () => ({}))).toBeNull()
  })
})

describe('the name in a yarn header', () => {
  it('is the first spec without its range, scoped or not, ranged or not', () => {
    const lock = [
      '"@vue/shared@^3.4.0", "@vue/shared@^3.4.21":',
      '  version "3.4.21"',
      'lodash@^4.0.0:',
      '  version "4.17.21"',
      'bare:',
      '  version "1.0.0"'
    ].join('\n')
    expect(parseYarnLock(lock)?.packages.map((one) => `${one.name}@${one.version}`)).toEqual([
      '@vue/shared@3.4.21',
      'lodash@4.17.21',
      'bare@1.0.0'
    ])
  })
})

describe('a row with neither side', () => {
  it('names no package', () => {
    expect(lockRow(null, undefined)).toMatchObject({ name: '', from: '', to: '' })
  })
})
