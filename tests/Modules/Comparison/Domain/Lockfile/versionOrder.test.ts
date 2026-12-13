import { describe, expect, it } from 'vitest'
import { versionOrder } from '../../../../../src/Modules/Comparison/Domain/Lockfile/versionOrder'

describe('the order of two versions', () => {
  it('is by number, part by part', () => {
    expect(versionOrder('1.9.0', '1.10.0')).toBeLessThan(0)
    expect(versionOrder('2.0.0', '1.99.99')).toBeGreaterThan(0)
    expect(versionOrder('1.2.3', '1.2.4')).toBeLessThan(0)
    expect(versionOrder('v1.2.3', '1.2.3-beta')).toBe(0)
  })

  it('is by text where either is not a version', () => {
    expect(versionOrder('abc', 'abd')).toBe(-1)
    expect(versionOrder('workspace:*', '1.0.0')).toBe(1)
    expect(versionOrder('1.0.0', 'latest')).toBe(-1)
  })
})
