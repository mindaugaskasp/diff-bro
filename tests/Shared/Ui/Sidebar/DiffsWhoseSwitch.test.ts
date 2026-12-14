import { describe, expect, it } from 'vitest'
import DiffsWhoseSwitch from '../../../../src/Shared/Ui/Sidebar/DiffsWhoseSwitch.vue'
import { mountComponent } from '../mountComponent'

const pressedOf = (buttons: readonly HTMLElement[]): (string | null)[] =>
  buttons.map((button) => button.getAttribute('aria-pressed'))

describe('DiffsWhoseSwitch', () => {
  it('names both groups with their counts and presses the one picked', async () => {
    const mounted = mountComponent(DiffsWhoseSwitch, { mine: 4, received: 2, whose: 'mine' })
    const buttons = mounted.findAll('button.whose-opt')
    expect(buttons.map((button) => button.textContent.trim())).toEqual(['Mine 4', 'Received 2'])
    expect(pressedOf(buttons)).toEqual(['true', 'false'])
    expect(mounted.find('.whose').getAttribute('aria-label')).not.toBe('')
    await mounted.setProps({ whose: 'received' })
    expect(pressedOf(buttons)).toEqual(['false', 'true'])
    expect(buttons[1]?.classList.contains('on')).toBe(true)
  })

  it('picks the group pressed', () => {
    const mounted = mountComponent(DiffsWhoseSwitch, { mine: 0, received: 0, whose: 'mine' })
    for (const button of mounted.findAll('button.whose-opt').toReversed()) button.click()
    expect(mounted.emissions('update:whose')).toEqual([['received'], ['mine']])
  })
})
