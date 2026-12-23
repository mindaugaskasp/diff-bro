import { describe, expect, it } from 'vitest'
import { sanitizeTabPlacement } from '../../../../../src/Modules/Settings/Domain/TabPlacement/sanitizeTabPlacement'

describe('sanitizeTabPlacement', () => {
  it('keeps a placement the app has', () => {
    expect(['top', 'left', 'right'].map(sanitizeTabPlacement)).toEqual(['top', 'left', 'right'])
  })

  it('falls back to the strip across the top', () => {
    expect([undefined, 'bottom', 3].map(sanitizeTabPlacement)).toEqual(['top', 'top', 'top'])
  })
})
