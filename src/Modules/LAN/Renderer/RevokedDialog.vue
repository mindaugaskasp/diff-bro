<script setup lang="ts">
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { LanStore } from './LanStore'
import type { Person } from './Person'

defineProps<{ store: LanStore; person: Person }>()
</script>

<template>
  <DialogShell
    size="medium"
    :title="$t('lan.stop.toldTitle', { name: person.name })"
    @close="store.dismissRevoked()"
  >
    <p class="body">{{ $t('lan.stop.toldBody') }}</p>
    <template #actions>
      <span class="spacer" />
      <button type="button" class="btn btn-primary" @click="store.dismissRevoked()">
        {{ $t('lan.stop.ok') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/StopSharingDialog.css"></style>
