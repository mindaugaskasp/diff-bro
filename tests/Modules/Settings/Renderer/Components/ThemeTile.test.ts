import { describe, expect, it } from 'vitest'
import ThemeTile from '../../../../../src/Modules/Settings/Renderer/Components/ThemeTile.vue'
import { THEMES } from '../../../../../src/Modules/Settings/Domain/Theme/themes'
import type { Theme } from '../../../../../src/Modules/Settings/Domain/Theme/Theme'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const themeNamed = (id: string): Theme => {
  const found = THEMES.find((theme) => theme.id === id)
  if (!found) throw new Error(`no theme ${id}`)
  return found
}

describe('ThemeTile', () => {
  it('names the theme it puts on and marks the one in use with a check', () => {
    const tile = mountComponent(ThemeTile, { theme: themeNamed('light'), isActive: true })
    const button = tile.find('button.theme-tile')
    expect(button.getAttribute('aria-label')).toBe('Use the Light theme')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.classList.contains('active')).toBe(true)
    expect(tile.find('.tile-name').textContent.trim()).toBe('Light')
    expect(tile.root.querySelectorAll('.tile-check')).toHaveLength(1)
    expect(tile.findAll('.onDark')).toHaveLength(0)
  })

  it('paints the ink of a dark ground light, and shows no check while not in use', () => {
    const tile = mountComponent(ThemeTile, { theme: themeNamed('dark'), isActive: false })
    expect(tile.find('button').getAttribute('aria-pressed')).toBe('false')
    expect(tile.root.querySelectorAll('.tile-check')).toHaveLength(0)
    expect(tile.findAll('.sp-bar.ink.onDark')).toHaveLength(1)
    expect(tile.find('.specimen').style.background).toBe('rgb(22, 27, 34)')
  })

  it('draws its specimen as one strip: the accent and one rule of ink, then the two dots', () => {
    const tile = mountComponent(ThemeTile, { theme: themeNamed('nord'), isActive: false })
    const parts = [...tile.find('.specimen').children].map((part) => part.className)
    expect(parts).toEqual(['sp-bar accent', 'sp-bar ink onDark', 'sp-dots'])
    expect(tile.findAll('.sp-dots .sp-dot')).toHaveLength(2)
  })

  it('asks to be picked on every click', async () => {
    const tile = mountComponent(ThemeTile, { theme: themeNamed('nord'), isActive: false })
    tile.find('button').click()
    await tile.setProps({ isActive: true })
    tile.find('button').click()
    expect(tile.emissions('pick')).toEqual([[], []])
  })
})
