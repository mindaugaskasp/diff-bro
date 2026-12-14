import { describe, expect, it } from 'vitest'
import SnippetsRetagDiffDialog from '../../../../src/App/RendererProcess/Snippets/SnippetsRetagDiffDialog.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { listedDiff } from './listedEntries'

type Mounted = ReturnType<typeof mountComponent>

async function retagging(): Promise<Mounted> {
  const mounted = mountComponent(SnippetsRetagDiffDialog, {})
  const vault = useVaultStore()
  vault.entries = [listedDiff('d1', { name: 'Release notes', tags: ['work', 'draft'] })]
  vault.requestRetag('d1')
  await mounted.settle()
  return mounted
}

const tagsOfDiff = (): readonly string[] => useVaultStore().entries[0]?.tags ?? []

describe('SnippetsRetagDiffDialog', () => {
  it('names the diff and offers its tags', async () => {
    const mounted = await retagging()
    expect(mounted.find('.dialog-note strong').textContent).toBe('“Release notes”')
    expect(mounted.findAll('.tag-chip').map((chip) => chip.textContent.trim())).toEqual([
      'work',
      'draft'
    ])
  })

  it('saves the tags left on the diff and closes', async () => {
    const mounted = await retagging()
    mounted.find('.tag-chip .x').click()
    await mounted.settle()
    mounted.find('.btn-primary').click()
    await mounted.settle()
    expect(tagsOfDiff()).toEqual(['draft'])
    expect(useVaultStore().pendingRetag).toBeNull()
    expect(mounted.findAll('.dialog-form')).toEqual([])
  })

  it('keeps the tags when cancelled', async () => {
    const mounted = await retagging()
    mounted.find('.tag-chip .x').click()
    mounted.find('.btn-ghost').click()
    await mounted.settle()
    expect(tagsOfDiff()).toEqual(['work', 'draft'])
    expect(useVaultStore().pendingRetag).toBeNull()
  })

  it('changes no tags when the save lands after the retag was let go', async () => {
    const mounted = await retagging()
    mounted.find('.tag-chip .x').click()
    await mounted.settle()
    useVaultStore().pendingRetag = null
    mounted.find('.btn-primary').click()
    await mounted.settle()
    expect(tagsOfDiff()).toEqual(['work', 'draft'])
  })
})
