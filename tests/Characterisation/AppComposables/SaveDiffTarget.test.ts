// A tab and the saved diff it was opened from are the same comparison, so
// saving after an edit rewrites that diff rather than stacking a second copy of
// it beside the first.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import type { SavedDiff } from '../../../src/Modules/Vault/Domain/SavedDiff'
import { activeTab, freshDesk, pairOf, removeMain } from './desk'
import { useSaveDiffTarget } from './subject'

beforeEach(() => {
  freshDesk()
})
afterEach(() => {
  removeMain()
})

// Put a saved diff on screen, in a tab linked to it, the way opening one does.
async function openSaved(
  kept: { ttlHours?: number | null; tags?: string[] } = {}
): Promise<string> {
  const { ttlHours = 1, tags = [] } = kept
  const id =
    (await useVaultStore().save('Nightly config', ttlHours, pairOf('a.txt', 'b.txt'), tags)) ?? ''
  useTabsStore().open(pairOf('a.txt', 'b.txt'), {
    diffSaved: true,
    entryId: id,
    name: 'Nightly config'
  })
  return id
}

const firstEntry = (): SavedDiff => {
  const [entry] = useVaultStore().entries
  if (!entry) throw new Error('nothing is saved')
  return entry
}

const openSample = (): void => {
  useTabsStore().open(pairOf('config-v1.json', 'config-v2.json'))
  activeTab().sample = true
}

describe('where a save lands', () => {
  it('offers the tags the tab suggests, such as who sent it', () => {
    activeTab().suggestedTags = ['lan/ana']
    expect(useSaveDiffTarget().initial().tags).toEqual(['lan/ana'])
  })

  it('offers the tour’s sample with the example tag', () => {
    openSample()
    expect(useSaveDiffTarget().initial().tags).toEqual(['example'])
  })

  it('offers the tour’s sample kept until deleted, not expiring', () => {
    openSample()
    expect(useSaveDiffTarget().initial().secure).toBe(false)
  })

  it('offers any other new comparison with no tags', () => {
    useTabsStore().open(pairOf('a.txt', 'b.txt'))
    expect(useSaveDiffTarget().initial().tags).toEqual([])
    expect(useSaveDiffTarget().initial().secure).toBe(true)
  })

  it('rewrites the diff the tab already is, instead of adding a second one', async () => {
    const id = await openSaved()
    const vault = useVaultStore()
    const target = useSaveDiffTarget()
    expect(target.isUpdate.value).toBe(true)

    const again = await target.commit({
      name: 'Nightly config',
      ttlHours: 1,
      snapshot: pairOf('a.txt', 'c.txt'),
      tags: []
    })

    expect(again).toBe(id)
    expect(vault.entries).toHaveLength(1)
    await expect(vault.load(id)).resolves.toMatchObject({ right: { name: 'c.txt' } })
  })

  it('keeps the entry’s identity and its star across an update', async () => {
    const id = await openSaved()
    const vault = useVaultStore()
    vault.toggleFavorite(id)
    const { createdAt } = firstEntry()

    await useSaveDiffTarget().commit({
      name: 'Renamed',
      ttlHours: 8,
      snapshot: pairOf('a.txt', 'c.txt'),
      tags: ['nightly']
    })

    const entry = firstEntry()
    expect(entry.id).toBe(id)
    expect(entry.createdAt).toBe(createdAt)
    expect(entry.favorite).toBe(true)
    expect(entry.name).toBe('Renamed')
    expect(entry.tags).toContain('nightly')
  })

  it('offers the entry’s own name, tags and expiry back to the dialog', async () => {
    await openSaved({ ttlHours: null, tags: ['nightly'] })
    const { initial } = useSaveDiffTarget()
    expect(initial()).toMatchObject({ name: 'Nightly config', secure: false, tags: ['nightly'] })
  })

  it('makes a NEW diff when the tab is not linked to one', async () => {
    useDiffStore().restore(pairOf('a.txt', 'b.txt'))
    const target = useSaveDiffTarget()
    expect(target.isUpdate.value).toBe(false)
    await target.commit({
      name: 'Fresh',
      ttlHours: 1,
      snapshot: pairOf('a.txt', 'b.txt'),
      tags: []
    })
    expect(useVaultStore().entries).toHaveLength(1)
  })

  it('never rewrites a diff that came from someone else', async () => {
    const vault = useVaultStore()
    const id =
      (await vault.receive({
        name: 'Theirs',
        payload: pairOf('a.txt', 'b.txt'),
        createdAt: Date.now(),
        expiresAt: Date.now() + 3_600_000,
        from: 'ab:cd:ef'
      })) ?? ''
    useTabsStore().open(pairOf('a.txt', 'b.txt'), { diffSaved: true, entryId: id, name: 'Theirs' })

    const target = useSaveDiffTarget()
    expect([target.isUpdate.value, target.entry.value]).toEqual([false, null])
    await target.commit({
      name: 'Mine now',
      ttlHours: 1,
      snapshot: pairOf('a.txt', 'c.txt'),
      tags: []
    })
    expect(vault.entries).toHaveLength(2)
    expect(vault.entries.find((entry) => entry.id === id)?.name).toBe('Theirs')
  })
})

describe('the name a new diff is offered under', () => {
  it('is the pair it compares', () => {
    useTabsStore().open(pairOf('a.txt', 'b.txt'))
    expect(useSaveDiffTarget().initial()).toEqual({
      name: 'a.txt ↔ b.txt',
      secure: true,
      ttl: 1,
      tags: []
    })
  })

  it('is the name the tab was given, over the pair', () => {
    useTabsStore().open(pairOf('a.txt', 'b.txt'))
    activeTab().customTitle = 'Release check'
    expect(useSaveDiffTarget().initial().name).toBe('Release check')
  })

  it('is what the tab calls an empty comparison, with no side there yet', () => {
    expect(useSaveDiffTarget().initial().name).toBe('Untitled')
  })

  it('is the first line pasted, once pasted text has been compared', () => {
    const diff = useDiffStore()
    diff.receive('left', { name: 'Left (pasted)', content: 'replicas: 3\nimage: api' })
    diff.receive('right', { name: 'Right (pasted)', content: 'replicas: 5' })
    expect(useSaveDiffTarget().initial().name).toBe('replicas: 3')
  })

  it('is pasted text and the time, for pasted text', () => {
    useDiffStore().mode = 'paste'
    expect(useSaveDiffTarget().initial().name).toMatch(/^Pasted text \(.+\)$/)
  })

  it('saves anew, under the tab’s name, once the diff linked to the tab is deleted', async () => {
    const id = await openSaved()
    useVaultStore().remove(id)
    const target = useSaveDiffTarget()
    expect([target.isUpdate.value, target.initial().name]).toEqual([false, 'Nightly config'])
  })
})
