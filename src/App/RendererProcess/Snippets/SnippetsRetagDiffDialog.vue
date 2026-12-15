<script setup lang="ts">
import { RetagDiffDialog } from '../../../Modules/Snippets/renderer'
import { useSnippetStore } from './useSnippetStore'
import { useVaultStore } from '../Vault/useVaultStore'

const vault = useVaultStore()
const snippets = useSnippetStore()

function retag(tags: string[], colors: Record<string, string>): void {
  const pending = vault.pendingRetag
  if (pending) vault.setTags(pending.id, tags, colors)
  vault.cancelRetag()
}
</script>

<template>
  <RetagDiffDialog
    :store="snippets"
    :pending="vault.pendingRetag"
    @save="retag"
    @cancel="vault.cancelRetag()"
  />
</template>
