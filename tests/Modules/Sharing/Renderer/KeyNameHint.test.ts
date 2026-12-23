import { describe, expect, it } from 'vitest'
import KeyNameHint from '../../../../src/Modules/Sharing/Renderer/KeyNameHint.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('KeyNameHint', () => {
  it('shows only the count while the name is fine', () => {
    const mounted = mountComponent(KeyNameHint, { count: '3 / 40', hintId: 'name-hint' })
    expect(mounted.find('.count').textContent).toBe('3 / 40')
    expect(mounted.find('.key-name-hint').id).toBe('name-hint')
    expect(mounted.findAll('[role="alert"]')).toEqual([])
  })

  it('announces what is wrong beside the count', () => {
    const mounted = mountComponent(KeyNameHint, {
      count: '0 / 40',
      hintId: 'name-hint',
      message: 'Add a name first'
    })
    expect(mounted.find('[role="alert"]').textContent).toBe('Add a name first')
    expect(mounted.find('.count').textContent).toBe('0 / 40')
    expect(mounted.find('.problem').classList.contains('invalid')).toBe(false)
  })

  it('marks what is wrong as an error once it stopped an act', () => {
    const mounted = mountComponent(KeyNameHint, {
      count: '0 / 40',
      hintId: 'name-hint',
      message: 'Add a name first',
      isInvalid: true
    })
    expect(mounted.find('.problem').classList.contains('invalid')).toBe(true)
  })
})
