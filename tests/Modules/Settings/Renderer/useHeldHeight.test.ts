import { describe, expect, it } from 'vitest'
import { type Ref, type VNode, createApp, defineComponent, h, shallowRef } from 'vue'
import { useHeldHeight } from '../../../../src/Modules/Settings/Renderer/useHeldHeight'

function styleOnceMounted(isDrawn: boolean, height: number): { minHeight: string } {
  let made: Ref<{ minHeight: string }> | undefined
  createApp(
    defineComponent({
      setup() {
        const held = shallowRef<HTMLElement | null>(null)
        if (isDrawn) {
          held.value = document.createElement('div')
          Object.defineProperty(held.value, 'offsetHeight', { value: height })
        }
        made = useHeldHeight(held)
        return (): VNode => h('div')
      }
    })
  ).mount(document.createElement('div'))
  if (!made) throw new Error('the composable was never set up')
  return made.value
}

describe('useHeldHeight', () => {
  it('holds what was drawn first as the least height', () => {
    expect(styleOnceMounted(true, 412)).toEqual({ minHeight: '412px' })
  })

  it('holds nothing when nothing was drawn', () => {
    expect(styleOnceMounted(false, 412)).toEqual({ minHeight: '0px' })
  })
})
