import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import type { Size } from '../../../../src/Modules/QuickLook/Domain/Geometry'
import { useCardSize } from '../../../../src/Modules/QuickLook/Renderer/useCardSize'

const FULL: Size = { width: 760, height: 480 }
const BARE: Size = { width: 760, height: 70 }

function cardOver(isCompact = true): ReturnType<typeof useCardSize> & {
  readonly isAway: ReturnType<typeof ref<boolean>>
  readonly compact: ReturnType<typeof ref<boolean>>
  readonly fit: ReturnType<typeof vi.fn>
  readonly typeQuery: (text: string, rows: number) => Promise<void>
} {
  const query = ref('')
  const rowCount = ref(0)
  const isAway = ref(false)
  const compact = ref(isCompact)
  const fit = vi.fn()
  const card = useCardSize(
    { isCompact: () => compact.value, fullSize: () => FULL, fit },
    { query, rowCount: computed(() => rowCount.value), isAway: computed(() => isAway.value) }
  )
  const typeQuery = async (text: string, rows: number): Promise<void> => {
    query.value = text
    rowCount.value = rows
    await nextTick()
  }
  return Object.assign(card, { isAway, compact, fit, typeQuery })
}

describe('a card that starts compact', () => {
  it('is the field alone, and tells the window its size at once', () => {
    const card = cardOver()
    expect([card.size.value, card.pixels.value]).toEqual([{ kind: 'bare' }, BARE])
    expect(card.fit.mock.calls).toEqual([[BARE]])
  })

  it('grows to fit what is typed, never shrinks while typing, and collapses as the field empties', async () => {
    const card = cardOver()
    await card.typeQuery('a', 3)
    expect(card.size.value).toEqual({ kind: 'fit', rows: 3 })
    expect(card.fit.mock.calls.at(-1)).toEqual([{ width: 760, height: 236 }])
    await card.typeQuery('ab', 1)
    expect(card.size.value).toEqual({ kind: 'fit', rows: 3 })
    await card.typeQuery('  ', 1)
    expect(card.size.value).toEqual({ kind: 'bare' })
  })

  it('keeps the whole shelf as a fold opens with nothing typed', async () => {
    const card = cardOver()
    card.showFull()
    await card.typeQuery('', 12)
    expect(card.size.value).toEqual({ kind: 'full' })
    card.collapse()
    expect(card.size.value).toEqual({ kind: 'bare' })
  })

  it('is the whole card while a tool or the sheet is open, whatever is typed', async () => {
    const card = cardOver()
    card.isAway.value = true
    await nextTick()
    expect(card.size.value).toEqual({ kind: 'full' })
    await card.typeQuery('a', 1)
    expect(card.size.value).toEqual({ kind: 'full' })
    card.isAway.value = false
    await nextTick()
    expect(card.size.value).toEqual({ kind: 'full' })
  })

  it('starts each summons bare, or whole where work is waiting, asking again whether to be compact', () => {
    const card = cardOver()
    card.start(true)
    expect(card.size.value).toEqual({ kind: 'full' })
    card.start(false)
    expect(card.size.value).toEqual({ kind: 'bare' })
    card.compact.value = false
    card.start(false)
    expect([card.isCompact.value, card.size.value]).toEqual([false, { kind: 'full' }])
  })
})

describe('a card that does not start compact', () => {
  it('is the whole card throughout', async () => {
    const card = cardOver(false)
    expect([card.size.value, card.pixels.value]).toEqual([{ kind: 'full' }, FULL])
    await card.typeQuery('a', 2)
    card.collapse()
    expect(card.size.value).toEqual({ kind: 'full' })
    expect(card.fit.mock.calls).toEqual([[FULL]])
  })
})
