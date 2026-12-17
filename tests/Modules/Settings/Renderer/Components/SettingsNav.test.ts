import { describe, expect, it } from 'vitest'
import SettingsNav from '../../../../../src/Modules/Settings/Renderer/Components/SettingsNav.vue'
import { settingsGroups } from '../../../../../src/Modules/Settings/Domain/Navigation/settingsGroups'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const groups = settingsGroups(false)
const every = groups.flatMap((group) => group.pages)

describe('SettingsNav', () => {
  it('lists every page under its group heading, with nothing to unfold', () => {
    const nav = mountComponent(SettingsNav, { groups, page: 'appearance' })
    expect(nav.findAll('.nav-heading').map((heading) => heading.textContent)).toEqual([
      'General',
      'Integrations',
      'Data'
    ])
    expect(nav.findAll('.nav-item')).toHaveLength(every.length)
    expect(nav.findAll('[aria-expanded]')).toEqual([])
    const [first] = nav.findAll('.nav-group')
    expect(first?.getAttribute('aria-labelledby')).toBe('settings-group-general')
    expect(nav.find('#settings-group-general').textContent).toBe('General')
  })

  it('marks the page that shows as current, and no other', () => {
    const nav = mountComponent(SettingsNav, { groups, page: 'behaviour' })
    const current = nav.findAll('.nav-item.active')
    expect(current.map((page) => page.getAttribute('aria-current'))).toEqual(['page'])
    expect(nav.findAll('.nav-item[aria-current]')).toHaveLength(1)
    expect(current.map((page) => page.textContent.trim())).toEqual(['Behaviour'])
  })

  it('asks for a page from any group as it is clicked', () => {
    const nav = mountComponent(SettingsNav, { groups, page: 'appearance' })
    nav
      .findAll('.nav-item')
      .find((page) => page.textContent.trim() === 'Storage')
      ?.click()
    expect(nav.emissions('page')).toEqual([['storage']])
  })

  it('names the shortcuts page after its heading, Quick look-up', () => {
    const nav = mountComponent(SettingsNav, { groups, page: 'appearance' })
    const labels = nav.findAll('.nav-item').map((page) => page.textContent.trim())
    expect(labels).not.toContain('Shortcuts')
    nav
      .findAll('.nav-item')
      .find((page) => page.textContent.trim() === 'Quick look-up')
      ?.click()
    expect(nav.emissions('page')).toEqual([['shortcuts']])
  })
})
