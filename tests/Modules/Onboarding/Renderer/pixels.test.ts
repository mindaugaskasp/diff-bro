import { describe, expect, it } from 'vitest'
import { pixels } from '../../../../src/Modules/Onboarding/Renderer/pixels'

describe('pixels', () => {
  it('writes a size as whole CSS pixels', () => {
    expect([pixels(12), pixels(12.4), pixels(12.5), pixels(-3.6)]).toEqual([
      '12px',
      '12px',
      '13px',
      '-4px'
    ])
  })
})
