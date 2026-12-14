import { describe, expect, it } from 'vitest'
import VaultDeleteDiffDialog from '../../../../src/App/RendererProcess/Vault/VaultDeleteDiffDialog.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'

describe('VaultDeleteDiffDialog', () => {
  it('asks about the diff the vault holds for deletion', async () => {
    const mounted = mountComponent(VaultDeleteDiffDialog, {})
    useVaultStore().requestDelete('d1', 'Release notes')
    await mounted.settle()
    expect(mounted.find('.dialog-note strong').textContent).toBe('“Release notes”')
  })

  it('deletes that diff from the vault on confirm', async () => {
    const mounted = mountComponent(VaultDeleteDiffDialog, {})
    const vault = useVaultStore()
    vault.entries = [savedDiffOf('d1'), savedDiffOf('d2')]
    vault.requestDelete('d1', 'd1')
    await mounted.settle()
    mounted.find('.btn-destructive').click()
    expect(vault.entries.map((entry) => entry.id)).toEqual(['d2'])
  })
})
