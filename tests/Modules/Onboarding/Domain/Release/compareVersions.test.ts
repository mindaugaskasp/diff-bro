import { describe, expect, it } from 'vitest'
import { compareVersions } from '../../../../../src/Modules/Onboarding/Domain/Release/compareVersions'

describe('two versions of different lengths', () => {
  it('differ by the part only one of them has', () => {
    expect([compareVersions('0.17', '0.17.1'), compareVersions('0.17.1', '0.17')]).toEqual([-1, 1])
  })
})
