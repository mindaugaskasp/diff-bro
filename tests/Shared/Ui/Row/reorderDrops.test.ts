import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { reorderDrops } from '../../../../src/Shared/Ui/Row/reorderDrops'
import type { DropHalf } from '../../../../src/Shared/Ui/Row/DropHalf'
import type { ReorderRow } from '../../../../src/Shared/Ui/Row/ReorderRow'

describe('a drag over a row with no transfer to mark', () => {
  it('still marks where it would land', () => {
    const source = ref<ReorderRow | null>({ group: 'own', index: 0 })
    const target = ref<(ReorderRow & { half: DropHalf }) | null>(null)
    const drops = reorderDrops({ source, target, commit: vi.fn() })
    drops.onDragOver(
      { clientY: 0, dataTransfer: null, preventDefault: vi.fn() },
      { group: 'own', index: 2 }
    )
    expect(target.value).toEqual({ group: 'own', index: 2, half: 'above' })
  })
})
