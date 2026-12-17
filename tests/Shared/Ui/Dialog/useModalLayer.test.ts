import { describe, expect, it } from 'vitest'
import DialogShell from '../../../../src/Shared/Ui/Dialog/DialogShell.vue'
import { OPEN_DIALOG_COUNT } from '../../../../src/Shared/Ui/Dialog/openDialogCount'
import { mountComponent } from '../mountComponent'

const escape = (): void => {
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  )
}

describe('the window’s modal stack', () => {
  it('lets only the top-most dialog hear Escape', () => {
    const below = mountComponent(DialogShell, { size: 'medium', title: 'Below' })
    const above = mountComponent(DialogShell, { size: 'small', title: 'Above' })
    escape()
    expect([below.emissions('close'), above.emissions('close')]).toEqual([[], [[]]])
    above.unmount()
    escape()
    expect(below.emissions('close')).toEqual([[]])
  })

  it('hands Escape on to the top-most dialog that keeps it, and to no one below', () => {
    const below = mountComponent(DialogShell, { size: 'medium', title: 'Below' })
    const above = mountComponent(DialogShell, {
      size: 'small',
      title: 'Above',
      shouldCloseOnEscape: false
    })
    escape()
    expect(above.emissions('escape')).toHaveLength(1)
    expect([below.emissions('close'), above.emissions('close')]).toEqual([[], []])
  })

  it('leaves Escape to a popover open inside the top-most dialog', () => {
    const shell = mountComponent(DialogShell, { size: 'medium', title: 'Holding a menu' })
    const menu = document.createElement('div')
    menu.className = 'popover'
    shell.find('.dialog').append(menu)
    escape()
    expect(shell.emissions('close')).toEqual([])
    menu.remove()
    escape()
    expect(shell.emissions('close')).toEqual([[]])
  })

  it('counts every layer, and stops listening when the last one goes', () => {
    const first = mountComponent(DialogShell, { size: 'small', title: 'One' })
    const second = mountComponent(DialogShell, { size: 'small', title: 'Two' })
    expect(OPEN_DIALOG_COUNT.value).toBe(2)
    first.unmount()
    second.unmount()
    expect(OPEN_DIALOG_COUNT.value).toBe(0)
    expect(() => {
      escape()
    }).not.toThrow()
  })
})
