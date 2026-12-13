<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { VaultStore } from './VaultStore'

const props = defineProps<{ store: VaultStore }>()

const pending = computed(() => props.store.pendingDelete)
</script>

<template>
  <DialogShell
    v-if="pending"
    width="320px"
    :title="$t('vaultCategoryDeleteDialog.deleteSavedDiff')"
    :is-closable="false"
    @close="store.cancelDelete()"
  >
    <p class="dialog-note">
      <i18n-t keypath="vaultCategoryDeleteDialog.confirm" tag="span">
        <template #name
          ><strong>“{{ pending.name }}”</strong></template
        >
      </i18n-t>
    </p>
    <template #actions>
      <button class="btn btn-destructive" @click="store.confirmDelete()">
        {{ $t('vaultCategoryDeleteDialog.delete') }}
      </button>
      <button class="btn btn-ghost" @click="store.cancelDelete()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>
<style scoped src="./Styles/DeleteDiffDialog.css"></style>
