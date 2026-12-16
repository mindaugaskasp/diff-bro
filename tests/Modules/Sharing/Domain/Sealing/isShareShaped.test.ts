import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isShareShaped } from '../../../../../src/Modules/Sharing/Domain/Sealing/isShareShaped'

const GOLDEN = join(
  import.meta.dirname,
  '../../../../data/golden/sharing/d11d0f747439f28ccc0e6d802c41f64b.diffbro'
)
const golden: unknown = JSON.parse(readFileSync(GOLDEN, 'utf8'))

describe('isShareShaped', () => {
  it('takes a released share file as it was written', () => {
    expect(isShareShaped(golden)).toBe(true)
  })

  it('refuses a share carrying a field the format does not have', () => {
    expect(isShareShaped({ ...Object(golden), padding: 'x' })).toBe(false)
  })
})
