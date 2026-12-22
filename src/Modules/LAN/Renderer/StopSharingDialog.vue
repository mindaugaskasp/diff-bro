<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { LanStore } from './LanStore'
import type { Person } from './Person'

const props = defineProps<{ store: LanStore; person: Person }>()

const waitingCount = computed(
  () => props.store.offers.filter((offer) => offer.fp === props.person.fp).length
)
</script>

<template>
  <DialogShell
    size="medium"
    :title="$t('lan.stop.title', { name: person.name })"
    @close="store.cancelStop()"
  >
    <p class="body">{{ $t('lan.stop.body', waitingCount) }}</p>
    <p class="dialog-note">{{ $t('lan.stop.told') }}</p>
    <template #actions>
      <span class="spacer" />
      <button type="button" class="btn btn-ghost" @click="store.cancelStop()">
        {{ $t('common.cancel') }}
      </button>
      <button type="button" class="btn btn-destructive" @click="store.stopSharing(person)">
        {{ $t('lan.stop.confirm') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/StopSharingDialog.css"></style>
