import { describe, expect, it } from 'vitest'
import TagGlyph from '../../../../../src/Modules/Snippets/Renderer/Tag/TagGlyph.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const inkOf = (color?: string | null): string =>
  mountComponent(TagGlyph, color === undefined ? {} : { color })
    .find('svg.tglyph', SVGElement)
    .style.getPropertyValue('--tc')

describe('TagGlyph', () => {
  it('inks a tag in its own colour', () => {
    expect(inkOf('#e9687e')).toBe('#e9687e')
  })

  it('falls back to the dim ink when no colour is given', () => {
    expect(inkOf()).toBe('var(--text-dim)')
  })

  it('leaves the ink to the stylesheet for a tag the registry does not know', () => {
    expect(inkOf(null)).toBe('')
  })

  it('is hidden from assistive technology', () => {
    const glyph = mountComponent(TagGlyph, {}).find('svg', SVGElement)
    expect(glyph.getAttribute('aria-hidden')).toBe('true')
  })
})
