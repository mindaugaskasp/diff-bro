import { describe, expect, it } from 'vitest'
import HomeDeleteButton from '../../../../src/App/RendererProcess/Home/HomeDeleteButton.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const TILE = {
  kind: 'diff',
  id: 'd1',
  name: 'Release notes',
  hue: 'diff',
  icon: 'diff',
  tags: []
} as const

describe('HomeDeleteButton', () => {
  it('is named for the tile it deletes', () => {
    const button = mountComponent(HomeDeleteButton, { tile: TILE }).find('button.home-delete')
    expect(button.getAttribute('aria-label')).toBe('Delete Release notes')
    expect(button.dataset['tip']).toBe('Delete')
  })

  it('asks the vault to delete the tile, and the click stops at the button', () => {
    const mounted = mountComponent(HomeDeleteButton, { tile: TILE })
    const clicks: Event[] = []
    mounted.root.addEventListener('click', (click) => clicks.push(click))
    mounted.find('button').click()
    expect(useVaultStore().pendingDelete).toEqual({ id: 'd1', name: 'Release notes' })
    expect(clicks).toEqual([])
  })
})
