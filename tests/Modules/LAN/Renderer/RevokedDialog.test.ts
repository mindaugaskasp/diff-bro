import { describe, expect, it } from 'vitest'
import RevokedDialog from '../../../../src/Modules/LAN/Renderer/RevokedDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { ANA_FP, lanWorld } from './lanStoreFake'

const ANA = { fp: ANA_FP, name: 'Ana' }

describe('RevokedDialog', () => {
  it.each([
    ['OK', '.btn-primary'],
    ['the close button', '.dialog-close']
  ])('says who stopped sharing, and goes on %s', (_name, selector) => {
    const { store, pinia } = lanWorld()
    store.revokedBy = ANA
    const mounted = mountComponent(RevokedDialog, { store, person: ANA }, { pinia })
    expect(mounted.find('.dialog h3').textContent).toBe('Ana stopped sharing with you')
    expect(mounted.find('p.body').textContent).toContain('add them with a new code')
    mounted.find(selector).click()
    expect(store.revokedBy).toBeNull()
  })
})
