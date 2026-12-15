import { describe, expect, it } from 'vitest'
import { diffBinding } from '../../../../src/Modules/Vault/Domain/diffBinding'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { sealText } from '../../../../src/Modules/Vault/Infrastructure/sealText'
import { type VaultWorld, openVaultWorld } from './vaultWorld'

const PAYLOAD = { left: 'a', right: 'b' }

async function savedDiff(world: VaultWorld): Promise<SavedDiff> {
  const id = await world.store.save('one', null, PAYLOAD, ['work'])
  const saved = world.store.entries.find((diff) => diff.id === id)
  if (!saved) throw new Error('the diff was not saved')
  return saved
}

// Main seals other text under the diff's own binding, as a corrupt write would.
function resealAs(world: VaultWorld, saved: SavedDiff, plaintext: string): void {
  const bound = diffBinding(saved.id, saved.createdAt, saved.expiresAt, saved.from)
  Object.assign(saved, sealText(world.key, plaintext, bound))
}

describe('the vault seals each diff bound to its own metadata', () => {
  it('opens what it sealed', async () => {
    const world = openVaultWorld()
    const saved = await savedDiff(world)
    await expect(world.store.load(saved.id)).resolves.toEqual(PAYLOAD)
  })

  it('refuses a diff whose expiry was moved after it was sealed, and drops it', async () => {
    const world = openVaultWorld()
    const saved = await savedDiff(world)
    saved.expiresAt = Date.now() + 1_000_000
    await expect(world.store.load(saved.id)).resolves.toBeNull()
    expect(world.store.entries).toEqual([])
  })

  it('drops a diff whose content opens but is not JSON', async () => {
    const world = openVaultWorld()
    const saved = await savedDiff(world)
    resealAs(world, saved, 'not json {')
    await expect(world.store.load(saved.id)).resolves.toBeNull()
    expect(world.store.entries).toEqual([])
  })

  it('keeps a diff whose content is JSON but not a diff, and answers nothing for it', async () => {
    const world = openVaultWorld()
    const saved = await savedDiff(world)
    resealAs(world, saved, '42')
    world.store.keyError = 'vault-key-unavailable'
    await expect(world.store.load(saved.id)).resolves.toBeNull()
    expect(world.store.entries.map((diff) => diff.id)).toEqual([saved.id])
    expect(world.store.keyError).toBeNull()
  })
})
