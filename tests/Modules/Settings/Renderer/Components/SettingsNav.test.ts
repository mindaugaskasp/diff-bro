import { describe, expect, it } from 'vitest'
import SettingsNav from '../../../../../src/Modules/Settings/Renderer/Components/SettingsNav.vue'
import { settingsGroups } from '../../../../../src/Modules/Settings/Domain/Navigation/settingsGroups'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const groups = settingsGroups(false)
const [firstGroup, secondGroup] = groups
if (!firstGroup || !secondGroup) throw new Error('the settings have fewer than two groups')
const [firstPage, secondPage] = firstGroup.pages
if (!firstPage || !secondPage) throw new Error('the first group has fewer than two pages')

describe('SettingsNav', () => {
  it('lists every group closed but the open one, whose pages show', () => {
    const nav = mountComponent(SettingsNav, {
      groups,
      page: firstPage.id,
      open: firstGroup.id
    })
    const rows = nav.findAll('.nav-group-row')
    expect(rows).toHaveLength(groups.length)
    expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(
      groups.map((group) => String(group.id === firstGroup.id))
    )
    expect(nav.findAll('.nav-child')).toHaveLength(firstGroup.pages.length)
    expect(nav.root.querySelectorAll('.nav-chevron')).toHaveLength(groups.length)
  })

  it('marks the page that shows as current, and no other', () => {
    const nav = mountComponent(SettingsNav, {
      groups,
      page: secondPage.id,
      open: firstGroup.id
    })
    const current = nav.findAll('.nav-child.active')
    expect(current.map((page) => page.getAttribute('aria-current'))).toEqual(['page'])
    expect(nav.findAll('.nav-child[aria-current]')).toHaveLength(1)
    expect(current.map((page) => page.textContent.trim())).toEqual(['Behaviour'])
  })

  it('shows no page while every group is closed', () => {
    const nav = mountComponent(SettingsNav, { groups, page: '', open: null })
    expect(nav.findAll('.nav-child')).toHaveLength(0)
  })

  it('asks for a group and for a page as they are clicked', async () => {
    const nav = mountComponent(SettingsNav, {
      groups,
      page: firstPage.id,
      open: firstGroup.id
    })
    nav.findAll('.nav-group-row')[1]?.click()
    nav.findAll('.nav-child')[1]?.click()
    await nav.setProps({ open: secondGroup.id })
    expect(nav.emissions('group')).toEqual([[secondGroup.id]])
    expect(nav.emissions('page')).toEqual([[secondPage.id]])
    expect(nav.findAll('.nav-child')).toHaveLength(secondGroup.pages.length)
  })
})
