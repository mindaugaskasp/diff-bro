import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import SavedDiffRowMenu from '../../../../src/App/RendererProcess/Vault/SavedDiffRowMenu.vue'
import { useSavedDiffRowMenu } from '../../../../src/App/RendererProcess/Vault/useSavedDiffRowMenu'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'

type Shown = Mounted<PropsOf<typeof SavedDiffRowMenu>>

const revealed: string[] = []
const api = {
  openText: (): Promise<{ ok: false; error: 'vault-key-unavailable' }> =>
    Promise.resolve({ ok: false, error: 'vault-key-unavailable' }),
  thawView: (): ReturnType<Window['api']['thawView']> => Promise.resolve(ok(null)),
  storeReveal: (name: string): Promise<Record<string, never>> => {
    revealed.push(name)
    return Promise.resolve({})
  }
}

function menuFor(changes: Partial<SavedDiff> = {}, id = 'd1'): Shown {
  revealed.length = 0
  const pinia = createPinia()
  setActivePinia(pinia)
  useVaultStore().entries = [savedDiffOf('d1', { name: 'Release', ...changes })]
  return mountComponent(SavedDiffRowMenu, { anchor: { id, x: 10, y: 20 } }, { api, pinia })
}

const words = (menu: Shown): string[] =>
  menu.findAll('.ctx-label').map((label) => label.textContent)

async function pick(menu: Shown, action: string): Promise<void> {
  menu.find(`[data-action="${action}"]`).click()
  await menu.settle()
}

describe('SavedDiffRowMenu, a diff of your own', () => {
  it('lists the row’s actions in words, Delete apart and last', () => {
    const menu = menuFor()
    expect(menu.find('.rcm').getAttribute('aria-label')).toBe('Row actions')
    expect(words(menu)).toEqual([
      'Favorite',
      'Share…',
      'Edit Tags…',
      'Export as Image…',
      'Show in Folder',
      'Delete…'
    ])
    expect(menu.findAll('[role="separator"]')).toHaveLength(1)
    expect(menu.find('[data-action="delete"]').classList.contains('danger')).toBe(true)
  })

  it('stars, shares, retags and asks to delete the diff', async () => {
    const menu = menuFor()
    await pick(menu, 'favorite')
    expect(useVaultStore().entries[0]?.favorite).toBe(true)
    await pick(menu, 'share')
    expect(useShareStore().entryId).toBe('d1')
    await pick(menu, 'retag')
    expect(useVaultStore().pendingRetag).toEqual({ id: 'd1', name: 'Release', tags: [] })
    await pick(menu, 'delete')
    expect(useVaultStore().pendingDelete).toEqual({ id: 'd1', name: 'Release' })
    expect(menu.emissions('close')).toHaveLength(4)
  })

  it('reveals the vault file by its store name', async () => {
    const menu = menuFor()
    await pick(menu, 'reveal')
    expect(revealed).toEqual(['vault'])
  })

  it('exports the diff as an image, saying so when it cannot be opened', async () => {
    const menu = menuFor()
    await pick(menu, 'image')
    await vi.waitFor(() => {
      expect([useDiffStore().notice, useImageExportStore().isTaking]).toEqual([
        'This saved diff has expired or could not be decrypted.',
        false
      ])
    })
  })

  it('offers Unfavorite on a favourite, and no image of a spreadsheet', () => {
    expect(words(menuFor({ favorite: true, format: 'excel' }))).toEqual([
      'Unfavorite',
      'Share…',
      'Edit Tags…',
      'Show in Folder',
      'Delete…'
    ])
  })
})

describe('SavedDiffRowMenu, other rows', () => {
  it('offers neither sharing nor the folder for a diff someone sent', () => {
    expect(words(menuFor({ from: 'Ana' }))).toEqual([
      'Favorite',
      'Edit Tags…',
      'Export as Image…',
      'Delete…'
    ])
  })

  it('is empty, and does nothing, for a row that is gone', () => {
    const menu = menuFor({}, 'gone')
    expect(menu.findAll('.ctx-item')).toEqual([])
    const asked = useSavedDiffRowMenu(() => 'gone')
    asked.pick('delete')
    expect(useVaultStore().pendingDelete).toBeNull()
  })

  it('does nothing for an action it does not offer', () => {
    menuFor()
    useSavedDiffRowMenu(() => 'd1').pick('nope')
    expect(useVaultStore().pendingDelete).toBeNull()
  })
})
