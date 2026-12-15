import { delimiter, join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isOnPath } from '../../../../src/Modules/Cli/Infrastructure/isOnPath'

const BIN = join('/home', 'someone', '.local', 'bin')
const SHIM = join(BIN, 'diffbro')

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isOnPath', () => {
  it('finds the shim directory among the ones the shell searches', () => {
    expect(isOnPath(SHIM, ['/usr/bin', BIN].join(delimiter))).toBe(true)
    expect(isOnPath(SHIM, '/usr/bin')).toBe(false)
  })

  it('reads the process PATH when given none', () => {
    vi.stubEnv('PATH', BIN)
    expect(isOnPath(SHIM)).toBe(true)
  })

  it('finds nothing on a PATH that is not set', () => {
    vi.stubEnv('PATH', undefined)
    expect(isOnPath(SHIM)).toBe(false)
  })
})
