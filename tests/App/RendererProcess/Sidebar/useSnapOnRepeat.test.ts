import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useSnapOnRepeat } from '../../../../src/App/RendererProcess/Sidebar/useSnapOnRepeat'

afterEach(() => {
  vi.restoreAllMocks()
})

async function flipsAt(times: readonly number[]): Promise<boolean[]> {
  const clock = vi.spyOn(performance, 'now')
  const flag = ref(false)
  const scope = effectScope()
  const isSnapping = scope.run(() => useSnapOnRepeat(() => flag.value))
  const seen: boolean[] = []
  for (const time of times) {
    clock.mockReturnValue(time)
    flag.value = !flag.value
    await nextTick()
    seen.push(isSnapping?.value ?? false)
  }
  scope.stop()
  return seen
}

describe('useSnapOnRepeat', () => {
  it('animates a lone toggle', async () => {
    expect(await flipsAt([5000])).toEqual([false])
  })

  it('snaps a toggle straight back, and animates again after a pause', async () => {
    expect(await flipsAt([5000, 5100, 5300, 6000])).toEqual([false, true, true, false])
  })
})
