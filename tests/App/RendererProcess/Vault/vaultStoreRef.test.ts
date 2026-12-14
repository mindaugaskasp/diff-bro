import { describe, expect, it } from 'vitest'
import { vaultStore } from '../../../../src/App/RendererProcess/Vault/vaultStoreRef'

// Nothing here loads useVaultStore, which is what fills the reference in.
describe('vaultStoreRef', () => {
  it('refuses to hand out the vault store before it has loaded', () => {
    expect(() => vaultStore()).toThrow('the vault store is not loaded')
  })
})
