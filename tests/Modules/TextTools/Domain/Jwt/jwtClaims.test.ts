import { describe, expect, it } from 'vitest'
import { jwtClaims } from '../../../../../src/Modules/TextTools/Domain/Jwt/jwtClaims'

describe('jwtClaims', () => {
  it('names the algorithm a header gives as text', () => {
    expect(jwtClaims({ alg: 'RS256' }, {}).alg).toBe('RS256')
  })

  it('shows an algorithm that is not text as written, and a missing one as a dash', () => {
    expect(jwtClaims({ alg: 5 }, {}).alg).toBe('5')
    expect(jwtClaims({ alg: { name: 'x' } }, {}).alg).toBe('{"name":"x"}')
    expect(jwtClaims(null, {}).alg).toBe('—')
  })
})
