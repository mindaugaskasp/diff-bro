import { describe, expect, it } from 'vitest'
import { describeUuid } from '../../../../../src/Modules/TextTools/Domain/Uuid/describeUuid'
import { stampUuid } from '../../../../../src/Modules/TextTools/Domain/Uuid/stampUuid'

describe('stampUuid', () => {
  it('stamps the version and the RFC variant over any bytes', () => {
    const stamped = stampUuid(new Uint8Array(16).fill(0xff), 7)
    expect(stamped).toBe('ffffffff-ffff-7fff-bfff-ffffffffffff')
    expect(describeUuid(stamped)).toEqual({ version: 7, variant: 'RFC 4122' })
  })
})
