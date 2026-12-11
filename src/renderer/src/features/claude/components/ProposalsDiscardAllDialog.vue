<script setup>
import DialogShell from '../../../../../Shared/Ui/DialogShell.vue'

defineProps({ count: { type: Number, required: true } })
const emit = defineEmits(['confirm', 'cancel'])
</script>

<template>
  <DialogShell
    width="420px"
    :title="$t('claude.proposals.discardAllTitle')"
    @close="emit('cancel')"
  >
    <p class="dialog-note">{{ $t('claude.proposals.discardAllNote', { n: count }) }}</p>
    <template #actions>
      <span class="spacer" />
      <button class="btn btn-ghost" @click="emit('cancel')">{{ $t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="emit('confirm')">
        {{ $t('claude.proposals.discardAll') }}
      </button>
    </template>
  </DialogShell>
</template>
