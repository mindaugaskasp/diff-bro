<script setup lang="ts">
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { MOD } from '../../../../Shared/Ui/Keyboard/mod'

withDefaults(defineProps<{ name?: string }>(), { name: '' })
const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <DialogShell width="420px" :title="$t('snippetDocument.repairTitle')" @close="emit('cancel')">
    <p class="dialog-note">{{ $t('snippetDocument.repairNote', { name, undo: `${MOD}+Z` }) }}</p>
    <template #actions>
      <span class="spacer" />
      <button class="btn btn-ghost" @click="emit('cancel')">{{ $t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="emit('confirm')">
        {{ $t('snippetDocument.repair') }}
      </button>
    </template>
  </DialogShell>
</template>
