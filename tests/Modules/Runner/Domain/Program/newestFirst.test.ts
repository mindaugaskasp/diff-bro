import { describe, expect, it } from 'vitest'
import { newestFirst } from '../../../../../src/Modules/Runner/Domain/Program/newestFirst'

const OLD = { path: '/old', version: '3.12' }
const NEW = { path: '/new', version: '3.12.1' }

const pathsOf = (programs: readonly { path: string }[]): string[] =>
  programs.map(({ path }) => path)

describe('newestFirst', () => {
  it('keeps two programs of the same version in the order they were found', () => {
    const found = [
      { path: '/usr/bin/python3', version: '3.12.1' },
      { path: '/usr/local/bin/python3', version: '3.12.1' }
    ]
    expect(pathsOf(newestFirst(found))).toEqual(['/usr/bin/python3', '/usr/local/bin/python3'])
  })

  it('compares versions of different lengths part by part', () => {
    expect(pathsOf(newestFirst([OLD, NEW]))).toEqual(['/new', '/old'])
    expect(pathsOf(newestFirst([NEW, OLD]))).toEqual(['/new', '/old'])
  })
})
