import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import type { LauncherSources } from '../../../../src/Modules/QuickLook/Renderer/LauncherSources'
import { useEditCurrent } from '../../../../src/Modules/QuickLook/Renderer/useEditCurrent'
import { useLauncherHandoff } from '../../../../src/Modules/QuickLook/Renderer/useLauncherHandoff'
import { useLauncherRows } from '../../../../src/Modules/QuickLook/Renderer/useLauncherRows'

describe('a launcher with nothing in its library and no tools', () => {
  const nothing: LauncherSources = {
    snippetRows: () => [],
    toolRows: () => [],
    recentTools: () => [],
    isLibraryUnreadable: () => false
  }

  it('lists why and the row that creates, and rests on that row', () => {
    const rows = useLauncherRows(nothing, ref(''), ref(0))
    expect(rows.results.value.map((row) => row.kind)).toEqual(['notice', 'create'])
    expect(rows.current.value?.kind).toBe('create')
  })

  it('has no row in front of a selection past the end', () => {
    const selected = ref(0)
    const rows = useLauncherRows(nothing, ref(''), selected)
    selected.value = 9
    expect(rows.current.value).toBeNull()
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
    expect([taking.copyCue.value, taking.copiedIndex.value]).toEqual([{ name: '' }, 0])
  })
})
