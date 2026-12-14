import { describe, expect, it } from 'vitest'
import ProgramMenu from '../../../../src/Modules/Runner/Renderer/ProgramMenu.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const FOUND = [{ path: '/usr/bin/python3', version: '3.12.1', index: 0, isCurrent: true }]

describe('ProgramMenu', () => {
  it('asks to look again from its last row', () => {
    const { findAll, emissions } = mountComponent(ProgramMenu, {
      programs: FOUND,
      canFindAgain: true
    })
    findAll('[role="menuitem"]')[0]?.click()
    expect(emissions('findAgain')).toEqual([[]])
    expect(emissions('choose')).toEqual([])
  })

  it('lists no divider and no Find again when nothing was found and the language is off', () => {
    const { root } = mountComponent(ProgramMenu, { programs: [] })
    expect(root.querySelector('.sep')).toBeNull()
    expect(root.querySelectorAll('button')).toHaveLength(0)
  })
})
