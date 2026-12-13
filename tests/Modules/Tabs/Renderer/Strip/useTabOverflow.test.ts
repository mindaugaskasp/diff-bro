import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, ref } from 'vue'
import { useTabOverflow } from '../../../../../src/Modules/Tabs/Renderer/Strip/useTabOverflow'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('a strip whose track was never drawn', () => {
  it('watches nothing, has nothing off screen, and reveals nothing', () => {
    const observed: unknown[] = []
    vi.stubGlobal('ResizeObserver', function observer(): object {
      return {
        observe: (track: unknown): void => void observed.push(track),
        disconnect: (): void => undefined
      }
    })
    const seen: { strip: ReturnType<typeof useTabOverflow> | null } = { strip: null }
    const app = createApp({
      setup(): () => unknown {
        seen.strip = useTabOverflow(ref(null), () => 'a')
        return () => h('div')
      }
    })
    app.mount(document.createElement('div'))
    seen.strip?.revealActive()
    expect([observed, seen.strip?.isOverflowing.value]).toEqual([[], false])
    app.unmount()
  })
})
