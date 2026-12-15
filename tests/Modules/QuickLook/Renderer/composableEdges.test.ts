import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useEditCurrent } from '../../../../src/Modules/QuickLook/Renderer/useEditCurrent'
import { useLauncherHandoff } from '../../../../src/Modules/QuickLook/Renderer/useLauncherHandoff'
import { useLauncherRows } from '../../../../src/Modules/QuickLook/Renderer/useLauncherRows'

describe('a launcher with nothing to list', () => {
  it('has no row in front', () => {
    const rows = useLauncherRows(
      { snippetRows: () => [], toolRows: () => [], recentTools: () => [] },
      ref(''),
      ref(0)
    )
    expect([rows.results.value, rows.current.value]).toEqual([[], null])
  })
})

describe('a snippet row that carries no name or tags', () => {
  it('opens the sheet with an empty name and no tags', async () => {
    const open = vi.fn()
    const edit = useEditCurrent(
      async () => Promise.resolve('body'),
      ref({ kind: 'snippet', id: 'a' } as const),
      open
    )
    await edit.editCurrent()
    expect(open.mock.calls).toEqual([
      [{ id: 'a', name: '', tags: [], content: 'body', language: undefined }]
    ])
  })

  it('is copied under an empty name', async () => {
    const taking = useLauncherHandoff(
      {
        load: async () => Promise.resolve('body'),
        copyText: async () => Promise.resolve({ ok: true }),
        hide: (): void => undefined
      },
      { value: [{ kind: 'snippet', id: 'a' }] }
    )
    await taking.copy(0)
    expect([taking.copiedName.value, taking.copiedIndex.value]).toEqual(['', 0])
  })
})
