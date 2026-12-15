import { describe, expect, it } from 'vitest'
import {
  type PaneSizes,
  useMergePaneSizes
} from '../../../../src/Modules/Merge/Renderer/useMergePaneSizes'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type View, holderOf } from './mergeScene'

const ROW_WIDTH = 1000

interface Scene {
  readonly sizes: PaneSizes
  readonly kept: unknown[]
  readonly mounted: View
}

function scene(): Scene {
  const kept: unknown[] = []
  const persistence = {
    restore: (): unknown => null,
    persist: (...[, state]: [string, unknown]): void => void kept.push(state)
  }
  const held: PaneSizes[] = []
  const holder = holderOf(() => {
    held.push(useMergePaneSizes(persistence))
  })
  const { find, findAll, settle, unmount } = mountComponent(holder, {})
  const mounted = { find, findAll, settle, unmount }
  const [sizes] = held
  if (!sizes) throw new Error('the sizes were not made')
  return { sizes, kept, mounted }
}

const press = (sizes: PaneSizes, edge: 'ours' | 'merged', clientX: number): void => {
  sizes.start(edge, { clientX, currentTarget: { parentElement: { clientWidth: ROW_WIDTH } } })
}
const moveTo = (clientX: number): void => {
  window.dispatchEvent(new MouseEvent('pointermove', { clientX }))
}

describe('useMergePaneSizes', () => {
  it('keeps nothing when the view closes with no drag under way', () => {
    const { kept, mounted } = scene()
    mounted.unmount()
    expect(kept).toEqual([])
  })

  it('keeps the split when the view closes in the middle of a drag', () => {
    const { sizes, kept, mounted } = scene()
    press(sizes, 'ours', 333)
    moveTo(433)
    mounted.unmount()
    expect(kept).toHaveLength(1)
    moveTo(633)
    expect(sizes.isResizing.value).toBe(false)
  })

  it('follows only the grip pressed last', () => {
    const { sizes } = scene()
    press(sizes, 'ours', 333)
    press(sizes, 'merged', 667)
    moveTo(767)
    expect(sizes.columns.value).toBe('0.3333fr 0 0.4333fr 0 0.2333fr')
    window.dispatchEvent(new MouseEvent('pointerup'))
    expect(sizes.isResizing.value).toBe(false)
  })
})
