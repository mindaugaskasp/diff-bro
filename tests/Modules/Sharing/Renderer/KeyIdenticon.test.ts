import { describe, expect, it } from 'vitest'
import { identiconCells } from '../../../../src/Modules/Sharing/Domain/PublicKey/identiconCells'
import KeyIdenticon from '../../../../src/Modules/Sharing/Renderer/KeyIdenticon.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const litCells = (fingerprint?: string): boolean[] => {
  const mounted = mountComponent(KeyIdenticon, fingerprint === undefined ? {} : { fingerprint })
  return [...mounted.root.querySelectorAll('.identicon > span')].map((cell) =>
    cell.classList.contains('on')
  )
}

describe('KeyIdenticon', () => {
  it('lights the cells the fingerprint draws, hidden from assistive technology', () => {
    expect(litCells('a1b2 c3d4')).toEqual(identiconCells('a1b2 c3d4'))
    expect(document.body.querySelector('.identicon')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('draws a different pattern for a different key', () => {
    expect(litCells('0000 ffff')).not.toEqual(litCells('a1b2 c3d4'))
  })

  it('draws the no-key pattern before a fingerprint arrives', () => {
    expect(litCells()).toEqual(identiconCells(''))
    expect(litCells()).toHaveLength(25)
  })
})
