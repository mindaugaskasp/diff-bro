import { describe, expect, it } from 'vitest'
import { TAG_PALETTE } from '../../../../../src/Modules/Snippets/Domain/Tag/tagPalette'
import { useTentativeColors } from '../../../../../src/Modules/Snippets/Renderer/Tag/useTentativeColors'
import { openLibraryWorld } from '../libraryWorld'

describe('holding colours for new tags', () => {
  it('keeps the first colour held for a tag', () => {
    const colors = useTentativeColors(openLibraryWorld().store)
    colors.hold('fresh')
    colors.hold('other')
    colors.hold('fresh')
    expect(colors.heldFor(['fresh', 'other'])).toEqual({
      fresh: TAG_PALETTE[0],
      other: TAG_PALETTE[1]
    })
  })

  it('holds nothing for a tag the registry knows', () => {
    const { store } = openLibraryWorld({ tags: { ops: { color: '#c18f00', rank: 1 } } })
    const colors = useTentativeColors(store)
    colors.hold('ops')
    expect(colors.heldFor(['ops'])).toEqual({})
    expect(colors.colorFor('ops')).toBe('#c18f00')
  })
})
