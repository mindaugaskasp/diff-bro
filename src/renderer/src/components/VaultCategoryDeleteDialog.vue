<script setup>
import { computed } from 'vue'
import { useVaultStore } from '../stores/vaultStore'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'

const vault = useVaultStore()
const pending = computed(() => vault.pendingDelete)
</script>

<template>
  <DialogShell
    v-if="pending"
    width="320px"
    :title="$t('vaultCategoryDeleteDialog.deleteSavedDiff')"
    :is-closable="false"
    @close="vault.cancelDelete()"
  >
    <p class="dialog-note">
      <i18n-t keypath="vaultCategoryDeleteDialog.confirm" tag="span">
        <template #name
          ><strong>“{{ pending.name }}”</strong></template
        >
      </i18n-t>
    </p>
    <template #actions>
      <button class="btn btn-destructive" @click="vault.confirmDelete()">
        {{ $t('vaultCategoryDeleteDialog.delete') }}
      </button>
      <button class="btn btn-ghost" @click="vault.cancelDelete()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>
<style scoped src="./styles/VaultCategoryDeleteDialog.css"></style>
