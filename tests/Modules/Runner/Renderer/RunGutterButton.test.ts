import { describe, expect, it } from 'vitest'
import RunGutterButton from '../../../../src/Modules/Runner/Renderer/RunGutterButton.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const SPOT = { line: 4, firstLine: 1, lastLine: 4, top: 130, left: 13, width: 30, height: 20 }

describe('RunGutterButton', () => {
  it('covers the hovered line number and says what a press runs', () => {
    const { find } = mountComponent(RunGutterButton, { spot: SPOT })
    const button = find('button.run-gutter')
    expect(button.getAttribute('aria-label')).toBe('Run up to line 4')
    expect(button.dataset['tip']).toBe('Run up to line 4')
    expect(button.style.cssText).toBe('top: 130px; left: 13px; width: 30px; height: 20px;')
  })

  it('tells the gutter when the pointer is on it, and when it is pressed', () => {
    const { find, emissions } = mountComponent(RunGutterButton, { spot: SPOT })
    const button = find('button.run-gutter')
    button.dispatchEvent(new MouseEvent('mouseenter'))
    button.click()
    button.dispatchEvent(new MouseEvent('mouseleave'))
    expect([emissions('enter'), emissions('run'), emissions('leave')]).toEqual([[[]], [[]], [[]]])
  })

  it('is not there while no line is hovered', async () => {
    const { root, setProps } = mountComponent(RunGutterButton, { spot: SPOT })
    await setProps({ spot: null })
    expect(root.querySelector('button')).toBeNull()
  })
})
