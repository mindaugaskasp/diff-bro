import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope, ref } from 'vue'
import {
  type DialogResizing,
  useDialogResize
} from '../../../../src/Shared/Ui/Dialog/useDialogResize'
import type { DialogSize } from '../../../../src/Shared/Ui/Dialog/DialogSize'

function panelOf(width: number, height: number): DialogResizing['panel'] {
  const panel = document.createElement('div')
  Object.defineProperty(panel, 'offsetWidth', { value: width })
  Object.defineProperty(panel, 'offsetHeight', { value: height })
  return ref(panel)
}

const pressAt = (x: number, y: number): PointerEvent =>
  new PointerEvent('pointerdown', { clientX: x, clientY: y, cancelable: true })
const moveTo = (x: number, y: number): void => {
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }))
}
const release = (): void => {
  window.dispatchEvent(new MouseEvent('pointerup'))
}

function resizing(given: Partial<DialogResizing> = {}): {
  resize: ReturnType<typeof useDialogResize>
  reported: DialogSize[]
} {
  const reported: DialogSize[] = []
  const resize = useDialogResize({
    panel: panelOf(600, 400),
    width: '600px',
    onResize: (size) => reported.push(size),
    ...given
  })
  return { resize, reported }
}

beforeEach(() => {
  window.innerWidth = 2000
  window.innerHeight = 2000
})

describe('useDialogResize', () => {
  it('uses the CSS width and no height before any drag', () => {
    expect(resizing().resize.style.value).toEqual({ width: '600px', height: undefined })
    expect(resizing({ width: null }).resize.style.value).toEqual({
      width: undefined,
      height: undefined
    })
  })

  it('starts from a remembered size', () => {
    const { resize } = resizing({ initial: { width: 720, height: 560 } })
    expect(resize.style.value).toEqual({ width: '720px', height: '560px' })
  })

  it('fills the window while maximized, whatever size it holds', () => {
    const { resize } = resizing({ initial: { width: 720, height: 560 }, isMaximized: () => true })
    expect(resize.style.value).toEqual({ width: '100vw', height: '100vh' })
  })

  it('follows a drag and reports the size once, on release', () => {
    const { resize, reported } = resizing()
    const pressed = pressAt(100, 100)
    resize.beginResize('e', pressed)
    expect(pressed.defaultPrevented).toBe(true)
    moveTo(150, 100)
    expect(resize.style.value).toEqual({ width: '700px', height: '400px' })
    expect(reported).toEqual([])
    release()
    expect(reported).toEqual([{ width: 700, height: 400 }])
  })

  it('reports the size it started at for a press that never moved', () => {
    const { resize, reported } = resizing()
    resize.beginResize('se', pressAt(0, 0))
    release()
    expect(reported).toEqual([{ width: 600, height: 400 }])
  })

  it('clamps to a default floor when given none, and to most of the window', () => {
    const { resize, reported } = resizing()
    resize.beginResize('e', pressAt(0, 0))
    moveTo(-1000, 0)
    release()
    resize.beginResize('se', pressAt(0, 0))
    moveTo(9000, 9000)
    release()
    expect(reported).toEqual([
      { width: 320, height: 400 },
      { width: 1880, height: 1880 }
    ])
  })

  it('stops following after the release', () => {
    const { resize, reported } = resizing()
    resize.beginResize('se', pressAt(0, 0))
    moveTo(20, 20)
    release()
    moveTo(999, 999)
    release()
    expect(resize.style.value).toEqual({ width: '640px', height: '440px' })
    expect(reported).toHaveLength(1)
  })

  it('does nothing before the panel is mounted', () => {
    const { resize, reported } = resizing({ panel: ref(null) })
    const pressed = pressAt(0, 0)
    resize.beginResize('e', pressed)
    release()
    expect(pressed.defaultPrevented).toBe(false)
    expect(reported).toEqual([])
  })

  it('stops following a drag its dialog closed under, and reports no size', () => {
    const scope = effectScope()
    const held = scope.run(() => resizing())
    held?.resize.beginResize('se', pressAt(600, 400))
    scope.stop()
    moveTo(700, 500)
    release()
    expect([held?.resize.style.value, held?.reported]).toEqual([
      { width: '600px', height: undefined },
      []
    ])
  })

  it('has nothing to stop when its dialog closes with no drag begun', () => {
    const scope = effectScope()
    const held = scope.run(() => resizing())
    scope.stop()
    expect(held?.reported).toEqual([])
  })
})
