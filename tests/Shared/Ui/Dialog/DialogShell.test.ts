import { afterEach, describe, expect, it, vi } from 'vitest'
import { type VNode, h } from 'vue'
import DialogShell from '../../../../src/Shared/Ui/Dialog/DialogShell.vue'
import { OPEN_DIALOG_COUNT } from '../../../../src/Shared/Ui/Dialog/openDialogCount'
import { RESIZE_GRIPS } from '../../../../src/Shared/Ui/Dialog/resizeGrips'
import { mountComponent } from '../mountComponent'

type Mounted = ReturnType<typeof mountComponent<typeof DialogShell>>

const fields = (): VNode[] => [h('input', { id: 'first' }), h('button', { id: 'last' }, 'Go')]

const keyDown = (key: string): KeyboardEvent =>
  new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })

function pressedOn(target: Element, kind: 'pointerdown' | 'click'): void {
  target.dispatchEvent(new MouseEvent(kind, { bubbles: true }))
}

const mountSelfFocusing = (): Mounted =>
  mountComponent(
    DialogShell,
    { size: 'small', title: 'Twice' },
    {
      slots: {
        default: () =>
          h('input', {
            id: 'own',
            onVnodeMounted: (node: VNode) => {
              if (node.el instanceof HTMLElement) node.el.focus()
            }
          }),
        actions: () => h('button', { class: 'btn btn-primary' }, 'Go')
      }
    }
  )

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DialogShell', () => {
  it('is a labelled modal with a close button, its body and no action row of its own', () => {
    const mounted = mountComponent(
      DialogShell,
      { size: 'small', title: 'Settings' },
      { slots: { default: fields } }
    )
    const panel = mounted.find('.dialog')
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(panel.getAttribute('aria-label')).toBe('Settings')
    expect(panel.hasAttribute('data-tour')).toBe(false)
    expect(mounted.find('.dialog-header h3').textContent).toBe('Settings')
    expect(mounted.find('.dialog-close').getAttribute('aria-label')).toBe('Close')
    expect(mounted.findAll('.dialog-body #first')).toHaveLength(1)
    expect(mounted.findAll('.dialog-actions')).toEqual([])
    expect(mounted.findAll('.dlg-resize')).toEqual([])
  })

  it.each(['small', 'medium', 'large', 'huge'] as const)('takes the %s width token', (size) => {
    const mounted = mountComponent(DialogShell, { size, title: 'Sized' })
    expect(mounted.find('.dialog').style.width).toBe(`var(--dialog-${size})`)
  })

  it('names its panel for the tour and draws the actions given', () => {
    const mounted = mountComponent(
      DialogShell,
      { size: 'medium', title: 'Share', tour: 'share-dialog', isClosable: false },
      { slots: { actions: () => h('button', { class: 'ok' }, 'OK') } }
    )
    const panel = mounted.find('.dialog')
    expect(panel.dataset['tour']).toBe('share-dialog')
    expect(mounted.findAll('.dialog-close')).toEqual([])
    expect(mounted.find('.dialog-actions .ok').textContent).toBe('OK')
  })

  it('takes focus on open: a field asking for it first, then its primary, then itself', () => {
    const asking = mountComponent(
      DialogShell,
      { size: 'small', title: 'Name it' },
      {
        slots: {
          default: () => [h('input', { id: 'plain' }), h('input', { id: 'asks', autofocus: true })],
          actions: () => h('button', { class: 'btn btn-primary' }, 'Save')
        }
      }
    )
    expect(document.activeElement?.id).toBe('asks')
    asking.unmount()
    const primary = mountComponent(
      DialogShell,
      { size: 'small', title: 'Delete?' },
      {
        slots: {
          default: () => h('input', { id: 'plain' }),
          actions: () => [
            h('button', { class: 'btn' }, 'Cancel'),
            h('button', { class: 'btn btn-primary' }, 'Go')
          ]
        }
      }
    )
    expect(document.activeElement?.textContent).toBe('Go')
    primary.unmount()
    const bare = mountComponent(
      DialogShell,
      { size: 'small', title: 'Note' },
      { slots: { actions: () => h('button', { class: 'btn btn-primary', disabled: true }, 'Go') } }
    )
    const panel = bare.find('.dialog')
    expect(document.activeElement).toBe(panel)
    expect(panel.getAttribute('tabindex')).toBe('-1')
  })

  it('leaves focus where a field of its own already put it, and takes it again each time', () => {
    mountSelfFocusing().unmount()
    mountSelfFocusing()
    expect(document.activeElement?.id).toBe('own')
  })

  it('closes from its close button', () => {
    const mounted = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    mounted.find('.dialog-close').click()
    expect(mounted.emissions('close')).toEqual([[]])
  })

  it('gives focus back to what held it when it closes, if that is still on the page', () => {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.focus()
    const mounted = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    expect(document.activeElement).not.toBe(opener)
    mounted.unmount()
    expect(document.activeElement).toBe(opener)
    mountComponent(DialogShell, { size: 'small', title: 'Settings' }).unmount()
    opener.remove()
    const gone = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    expect(() => {
      gone.unmount()
    }).not.toThrow()
  })

  it('counts itself among the open dialogs while it is up', () => {
    const before = OPEN_DIALOG_COUNT.value
    const mounted = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    expect(OPEN_DIALOG_COUNT.value).toBe(before + 1)
    mounted.unmount()
    expect(OPEN_DIALOG_COUNT.value).toBe(before)
  })
})

describe('DialogShell and the keyboard', () => {
  it('closes on Escape, keeping the press from anything behind it', () => {
    const mounted = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    const behind = vi.fn()
    document.body.addEventListener('keydown', behind)
    const escape = keyDown('Escape')
    mounted.find('.dialog').dispatchEvent(escape)
    document.body.removeEventListener('keydown', behind)
    expect(mounted.emissions('close')).toEqual([[]])
    expect(behind).not.toHaveBeenCalled()
  })

  it('stays open on Escape while it holds unsaved input, and on any other key', () => {
    const mounted = mountComponent(DialogShell, {
      size: 'small',
      title: 'Edit',
      shouldCloseOnEscape: false
    })
    mounted.find('.dialog').dispatchEvent(keyDown('Escape'))
    mounted.find('.dialog').dispatchEvent(keyDown('Enter'))
    expect(mounted.emissions('close')).toEqual([])
  })

  it('wraps Tab from its last control back to its first', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body)
    const mounted = mountComponent(
      DialogShell,
      { size: 'small', title: 'Form', isClosable: false },
      { slots: { default: fields } }
    )
    mounted.find('#last').focus()
    const tab = keyDown('Tab')
    mounted.find('#last').dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(mounted.find('#first'))
  })
})

describe('DialogShell and its backdrop', () => {
  it('ignores a backdrop press unless it was asked to close on one', () => {
    const mounted = mountComponent(DialogShell, { size: 'small', title: 'Settings' })
    const backdrop = mounted.find('.dialog-backdrop')
    pressedOn(backdrop, 'pointerdown')
    pressedOn(backdrop, 'click')
    expect(mounted.emissions('close')).toEqual([])
  })

  it('closes on a press that began and ended on the backdrop, not one begun in the panel', () => {
    const mounted = mountComponent(DialogShell, {
      size: 'small',
      title: 'Settings',
      shouldCloseOnBackdrop: true
    })
    const backdrop = mounted.find('.dialog-backdrop')
    pressedOn(mounted.find('.dialog'), 'pointerdown')
    pressedOn(backdrop, 'click')
    expect(mounted.emissions('close')).toEqual([])
    pressedOn(backdrop, 'pointerdown')
    pressedOn(backdrop, 'click')
    expect(mounted.emissions('close')).toEqual([[]])
  })
})

function dragGrip(mounted: Mounted, offset: { x: number; y: number }): void {
  const grip = mounted.find('.dlg-resize.se')
  grip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: offset.x, clientY: offset.y }))
  window.dispatchEvent(new MouseEvent('pointerup'))
}

describe('a resizable DialogShell', () => {
  it('offers every grip, starts at its remembered size, and reports the size a drag leaves', async () => {
    const mounted = mountComponent(DialogShell, {
      size: 'large',
      title: 'Tool',
      isResizable: true,
      initialSize: { width: 500, height: 400 },
      minSize: { width: 100, height: 100 }
    })
    expect(mounted.findAll('.dlg-resize').map((grip) => grip.classList[1])).toEqual([
      ...RESIZE_GRIPS
    ])
    const panel = mounted.find('.dialog')
    expect(panel.classList.contains('dialog--resizable')).toBe(true)
    expect([panel.style.width, panel.style.height]).toEqual(['500px', '400px'])
    vi.spyOn(panel, 'offsetWidth', 'get').mockReturnValue(500)
    vi.spyOn(panel, 'offsetHeight', 'get').mockReturnValue(400)
    dragGrip(mounted, { x: 20, y: 10 })
    await mounted.settle()
    expect(mounted.emissions('resize')).toEqual([[{ width: 540, height: 420 }]])
    expect([panel.style.width, panel.style.height]).toEqual(['540px', '420px'])
  })

  it('starts at its size token until it remembers one', () => {
    const mounted = mountComponent(DialogShell, { size: 'large', title: 'Tool', isResizable: true })
    const panel = mounted.find('.dialog')
    expect([panel.style.width, panel.style.height]).toEqual(['var(--dialog-large)', ''])
  })

  it('fills the window with no grips while maximized', () => {
    const mounted = mountComponent(DialogShell, {
      size: 'large',
      title: 'Tool',
      isResizable: true,
      isMaximized: true
    })
    const panel = mounted.find('.dialog')
    expect([panel.style.width, panel.style.height]).toEqual(['100vw', '100vh'])
    expect(mounted.findAll('.dlg-resize')).toEqual([])
  })

  it('cannot be maximized unless it is resizable', () => {
    const mounted = mountComponent(DialogShell, {
      size: 'small',
      title: 'Plain',
      isMaximized: true
    })
    expect(mounted.find('.dialog').getAttribute('style')).toBe('width: var(--dialog-small);')
  })
})
