import { describe, expect, it } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import type { ChangeStepRequest } from '../../../../src/Shared/Ports/ChangeStepRequest'
import { type ChangeWalk, useChangeWalk } from '../../../../src/Shared/Ui/ChangeStep/useChangeWalk'

interface Change {
  readonly key: string
}

const changesOf = (...keys: string[]): Change[] => keys.map((key) => ({ key }))

interface Walking {
  readonly walk: ChangeWalk<Change>
  readonly changes: ReturnType<typeof shallowRef<Change[]>>
  readonly asked: ReturnType<typeof ref<ChangeStepRequest | null>>
  readonly revealed: string[]
}

function walking(...keys: string[]): Walking {
  const changes = shallowRef(changesOf(...keys))
  const asked = ref<ChangeStepRequest | null>(null)
  const revealed: string[] = []
  const walk = useChangeWalk({
    changes: () => changes.value,
    stepRequest: () => asked.value,
    reveal: (change) => {
      revealed.push(change.key)
    }
  })
  return { walk, changes, asked, revealed }
}

describe('useChangeWalk', () => {
  it('stands on the first change before any step', () => {
    const { walk, revealed } = walking('a', 'b', 'c')
    expect([walk.count.value, walk.place.value, walk.current.value?.key]).toEqual([3, 1, 'a'])
    expect(revealed).toEqual([])
  })

  it('steps on, revealing each change, and comes round to the first', () => {
    const { walk, revealed } = walking('a', 'b', 'c')
    walk.step(1)
    walk.step(1)
    expect([walk.place.value, walk.current.value?.key]).toEqual([3, 'c'])
    walk.step(1)
    expect([walk.place.value, revealed]).toEqual([1, ['b', 'c', 'a']])
  })

  it('steps back from the first change to the last', () => {
    const { walk, revealed } = walking('a', 'b', 'c')
    walk.step(-1)
    walk.step(-1)
    expect([walk.place.value, revealed]).toEqual([2, ['c', 'b']])
  })

  it('stands nowhere among no changes, and a step reveals nothing', () => {
    const { walk, revealed } = walking()
    walk.step(1)
    expect([walk.count.value, walk.current.value, revealed]).toEqual([0, null, []])
  })

  it('follows its change through a new list, and falls to the first where it is gone', () => {
    const { walk, changes } = walking('a', 'b', 'c')
    walk.step(1)
    changes.value = changesOf('x', 'a', 'b')
    expect([walk.place.value, walk.current.value?.key]).toEqual([3, 'b'])
    changes.value = changesOf('x', 'y')
    expect([walk.place.value, walk.current.value?.key]).toEqual([1, 'x'])
  })

  it('takes each step asked for by a command, the same one twice as two', async () => {
    const { walk, asked } = walking('a', 'b', 'c')
    asked.value = { delta: 1 }
    await nextTick()
    asked.value = { delta: 1 }
    await nextTick()
    expect(walk.place.value).toBe(3)
    asked.value = { delta: -1 }
    await nextTick()
    asked.value = null
    await nextTick()
    expect(walk.place.value).toBe(2)
  })
})
