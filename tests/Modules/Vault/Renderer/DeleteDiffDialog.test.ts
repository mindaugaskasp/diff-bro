import { describe, expect, it } from 'vitest'
import DeleteDiffDialog from '../../../../src/Modules/Vault/Renderer/DeleteDiffDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type VaultWorld, openVaultWorld } from './vaultWorld'

async function worldWithDiff(): Promise<{ world: VaultWorld; id: string }> {
  const world = openVaultWorld()
  const id = await world.store.save('Release notes', null, { left: 'a', right: 'b' })
  if (id === null) throw new Error('the diff was not saved')
  return { world, id }
}

describe('DeleteDiffDialog', () => {
  it('draws nothing until a delete is asked for', () => {
    const world = openVaultWorld()
    mountComponent(DeleteDiffDialog, { store: world.store }, { pinia: world.pinia })
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('names the diff it would delete, and closes from its corner', async () => {
    const { world, id } = await worldWithDiff()
    world.store.requestDelete(id, 'Release notes')
    const mounted = mountComponent(DeleteDiffDialog, { store: world.store }, { pinia: world.pinia })
    await mounted.settle()
    expect(mounted.find('.dialog-note strong').textContent).toBe('“Release notes”')
    mounted.find('.dialog-close').click()
    await mounted.settle()
    expect(world.store.pendingDelete).toBeNull()
  })

  it('deletes the diff on Delete', async () => {
    const { world, id } = await worldWithDiff()
    world.store.requestDelete(id, 'Release notes')
    const mounted = mountComponent(DeleteDiffDialog, { store: world.store }, { pinia: world.pinia })
    mounted.find('button.btn-destructive').click()
    await mounted.settle()
    expect(world.store.entries).toEqual([])
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('keeps the diff on Cancel and on Escape', async () => {
    const { world, id } = await worldWithDiff()
    world.store.requestDelete(id, 'Release notes')
    const mounted = mountComponent(DeleteDiffDialog, { store: world.store }, { pinia: world.pinia })
    mounted.find('button.btn-ghost').click()
    await mounted.settle()
    expect(world.store.pendingDelete).toBeNull()
    world.store.requestDelete(id, 'Release notes')
    await mounted.settle()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await mounted.settle()
    expect(world.store.pendingDelete).toBeNull()
    expect(world.store.entries.map((diff) => diff.id)).toEqual([id])
  })
})
