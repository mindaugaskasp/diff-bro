import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, type VNode, defineComponent, h, nextTick, ref } from 'vue'
import { useSettledText } from '../../../../../src/Modules/TextTools/Renderer/Json/useSettledText'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const LARGE = 'x'.repeat(20_001)

interface Settling {
  readonly text: Ref<string>
  readonly settledText: () => string
  readonly unmount: () => void
}

function settling(): Settling {
  const text = ref('')
  const held: { settled: Readonly<Ref<string>> | null } = { settled: null }
  const probe = defineComponent(() => {
    held.settled = useSettledText(text)
    return (): VNode => h('i')
  })
  const mounted = mountComponent(probe, {})
  return {
    text,
    settledText: (): string => held.settled?.value ?? '',
    unmount: (): void => {
      mounted.unmount()
    }
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the text as what is worked out from it reads it', () => {
  it('follows small text at once', async () => {
    const watched = settling()
    watched.text.value = '{"a": 1}'
    await nextTick()
    expect(watched.settledText()).toBe('{"a": 1}')
  })

  it('follows large text once typing has paused', async () => {
    const watched = settling()
    watched.text.value = LARGE
    await nextTick()
    vi.advanceTimersByTime(100)
    watched.text.value = `${LARGE} `
    await nextTick()
    vi.advanceTimersByTime(119)
    expect(watched.settledText()).toBe('')
    vi.advanceTimersByTime(1)
    expect(watched.settledText()).toBe(`${LARGE} `)
  })

  it('lets a pending pause go when it is unmounted', async () => {
    const watched = settling()
    watched.text.value = LARGE
    await nextTick()
    watched.unmount()
    vi.advanceTimersByTime(200)
    expect(watched.settledText()).toBe('')
  })
})
