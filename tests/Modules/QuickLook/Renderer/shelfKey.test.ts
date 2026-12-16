import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { CardSize } from '../../../../src/Modules/QuickLook/Domain/CardSize'
import { shelfKey } from '../../../../src/Modules/QuickLook/Renderer/shelfKey'

function keysOver(size: CardSize): {
  readonly press: (key: string) => KeyboardEvent
  readonly rowKeys: ReturnType<typeof vi.fn>
  readonly showFull: ReturnType<typeof vi.fn>
} {
  const rowKeys = vi.fn()
  const showFull = vi.fn()
  const onKeydown = shelfKey({ size: ref(size), showFull }, rowKeys)
  return {
    rowKeys,
    showFull,
    press: (key): KeyboardEvent => {
      const pressed = new KeyboardEvent('keydown', { key, cancelable: true })
      onKeydown(pressed)
      return pressed
    }
  }
}

describe('the down arrow on the search field alone', () => {
  it('brings out the shelf and keeps the key from the rows', () => {
    const keys = keysOver({ kind: 'bare' })
    const pressed = keys.press('ArrowDown')
    expect([pressed.defaultPrevented, keys.showFull.mock.calls.length]).toEqual([true, 1])
    expect(keys.rowKeys).not.toHaveBeenCalled()
  })
})

describe('any other key, or the down arrow over rows', () => {
  it('goes to the keys of the rows', () => {
    const bare = keysOver({ kind: 'bare' })
    const pressedUp = bare.press('ArrowUp')
    expect([bare.rowKeys.mock.calls, bare.showFull.mock.calls]).toEqual([[[pressedUp]], []])
    for (const size of [{ kind: 'full' }, { kind: 'fit', rows: 2 }] as const) {
      const shown = keysOver(size)
      const down = shown.press('ArrowDown')
      expect([down.defaultPrevented, shown.rowKeys.mock.calls, shown.showFull.mock.calls]).toEqual([
        false,
        [[down]],
        []
      ])
    }
  })
})
