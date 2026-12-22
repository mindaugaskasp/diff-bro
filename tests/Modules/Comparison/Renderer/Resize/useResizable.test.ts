import { beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { useResizable } from '../../../../../src/Modules/Comparison/Renderer/Resize/useResizable'

const press = {
  clientX: 0,
  clientY: 0,
  preventDefault: (): void => undefined,
  stopPropagation: (): void => undefined
}
const moveTo = (x: number, y: number): void => {
  window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }))
}

beforeEach(() => {
  window.innerWidth = 1000
  window.innerHeight = 1000
})

describe('useResizable', () => {
  it('follows a corner until the pointer is let go', () => {
    const panel = useResizable({ min: { width: 100, height: 100 } })
    panel.setCentered(400, 400)
    panel.beginResize('se', press)
    moveTo(50, 50)
    window.dispatchEvent(new MouseEvent('pointerup'))
    moveTo(200, 200)
    expect([panel.rect.width, panel.rect.height]).toEqual([450, 450])
  })

  it('stops following a drag its panel closed under', () => {
    const scope = effectScope()
    const panel = scope.run(() => useResizable({ min: { width: 100, height: 100 } }))
    panel?.setCentered(400, 400)
    panel?.beginResize('se', press)
    scope.stop()
    moveTo(50, 50)
    expect(panel?.rect.width).toBe(400)
  })

  it('has nothing to stop when its panel closes with no drag begun', () => {
    const scope = effectScope()
    const panel = scope.run(() => useResizable({ min: { width: 100, height: 100 } }))
    scope.stop()
    expect(panel?.rect.width).toBe(0)
  })
})
