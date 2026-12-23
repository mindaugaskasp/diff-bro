import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import SettingsAppearance from '../../../../../src/Modules/Settings/Renderer/Components/SettingsAppearance.vue'
import { THEMES } from '../../../../../src/Modules/Settings/Domain/Theme/themes'
import { i18n } from '../../../../../src/Shared/Ui/Locale/i18n'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const tileNamed = (label: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button.theme-tile')].find(
    (tile) => tile.getAttribute('aria-label') === `Use the ${label} theme`
  )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no tile for ${label}`)
  return found
}

describe('SettingsAppearance', () => {
  it('leads the light grounds with System, then the dark ones, lighting the one picked', () => {
    const { store } = settingsStoreOver()
    const appearance = mountComponent(SettingsAppearance, { store })
    const grids = appearance.findAll('.theme-grid')
    expect(grids.map((grid) => grid.querySelectorAll('.theme-tile').length)).toEqual([
      1 + THEMES.filter((theme) => !theme.dark).length,
      THEMES.filter((theme) => theme.dark).length
    ])
    expect(grids[0]?.querySelector('.theme-tile')?.getAttribute('aria-label')).toBe(
      'Use the System theme'
    )
    expect(appearance.findAll('.group-label').map((label) => label.textContent)).toEqual([
      'System and light',
      'Dark'
    ])
    expect(
      appearance.findAll('.theme-tile.active').map((tile) => tile.getAttribute('aria-label'))
    ).toEqual(['Use the System theme'])
  })

  it('names the daily theme in a line, and when it changes in another', () => {
    const { store } = settingsStoreOver()
    const appearance = mountComponent(SettingsAppearance, { store })
    const toggle = appearance.find('.setting-toggle')
    expect(toggle.textContent.trim()).toBe('Use a random theme each day')
    expect(toggle.nextElementSibling?.textContent).toBe('Changes at midnight.')
  })

  it('puts on the theme picked, and System again', async () => {
    const { store } = settingsStoreOver()
    const appearance = mountComponent(SettingsAppearance, { store })
    tileNamed('Nord').click()
    await appearance.settle()
    expect(store.pickedTheme).toBe('nord')
    expect(tileNamed('Nord').classList.contains('active')).toBe(true)
    tileNamed('System').click()
    expect(store.pickedTheme).toBe('system')
  })

  it('rotates the theme daily once asked, and stops again', async () => {
    const { store } = settingsStoreOver({ theme: 'dark' })
    const appearance = mountComponent(SettingsAppearance, { store })
    const daily = appearance.find('input[type="checkbox"]', HTMLInputElement)
    daily.click()
    await appearance.settle()
    expect(store.rotateThemeDaily).toBe(true)
    expect(daily.checked).toBe(true)
    daily.click()
    expect(store.rotateThemeDaily).toBe(false)
  })

  it('switches the language of the window to the one picked', async () => {
    const { store, toldLocales } = settingsStoreOver()
    const appearance = mountComponent(SettingsAppearance, { store })
    const picker = appearance.find('select', HTMLSelectElement)
    expect([...picker.options].map((option) => option.textContent.trim())).toEqual([
      'English',
      'Pseudolocale (testing)'
    ])
    picker.value = 'en-XA'
    picker.dispatchEvent(new Event('change'))
    await appearance.settle()
    expect(store.activeLocale).toBe('en-XA')
    expect(toldLocales).toEqual(['en-XA'])
    expect(i18n.global.locale.value).toBe('en-XA')
  })

  it('places the tabs where the reader picks, opening on Top', async () => {
    const { store, written } = settingsStoreOver()
    const appearance = mountComponent(SettingsAppearance, { store })
    const select = appearance.find('select[aria-label="Tab placement"]')
    if (!(select instanceof HTMLSelectElement)) throw new Error('no placement select')
    expect(select.value).toBe('top')
    expect([...select.options].map((option) => option.textContent)).toEqual([
      'Top',
      'Left',
      'Right'
    ])
    select.value = 'right'
    select.dispatchEvent(new Event('change'))
    await appearance.settle()
    expect(store.tabPlacement).toBe('right')
    expect(written()).toMatchObject({ tabPlacement: 'right' })
  })

  it('shows what the shell hands in below the language', () => {
    const { store } = settingsStoreOver()
    const appearance = mountComponent(
      SettingsAppearance,
      { store },
      { slots: { default: () => h('em', 'editor text') } }
    )
    expect(appearance.find('section > em').textContent).toBe('editor text')
  })
})
