import { describe, expect, it } from 'vitest'
import { NYAN_CATS } from '../../../../src/Shared/Ui/Theme/nyanCats'

describe('the cats of the Nyan theme', () => {
  it('are inlined images, never fetched', () => {
    expect(NYAN_CATS.length).toBeGreaterThan(1)
    expect(NYAN_CATS.every((cat) => cat.startsWith('data:image/'))).toBe(true)
  })
})
