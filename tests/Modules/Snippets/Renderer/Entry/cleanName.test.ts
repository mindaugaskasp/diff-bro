import { describe, expect, it } from 'vitest'
import { cleanName } from '../../../../../src/Modules/Snippets/Renderer/Entry/cleanName'

describe('the name a save keeps', () => {
  it('is the fallback when no name was given', () => {
    expect(cleanName(undefined, 'Kept name')).toBe('Kept name')
    expect(cleanName(null, 'Kept name')).toBe('Kept name')
  })
})
