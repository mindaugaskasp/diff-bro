<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { tabLabel } from '../../Domain/Name/tabLabel'
import type { TabsStore } from '../Store/TabsStore'

// Room is made by closing the oldest tab only where the reader asked for
// that, and its work is not always to spare: this is where they say so.
const props = defineProps<{ store: TabsStore }>()
const name = computed(() =>
  tabLabel(props.store.tabs.find((tab) => tab.id === props.store.pendingEvict?.id))
)
</script>

<template>
  <DialogShell
    width="380px"
    :title="$t('tabEvictDialog.makeRoom')"
    :is-closable="false"
    @close="store.cancelEvict()"
  >
    <p class="dialog-note">
      <i18n-t keypath="tabEvictDialog.willClose" tag="span">
        <template #name
          ><strong>“{{ name }}”</strong></template
        >
      </i18n-t>
    </p>
    <template #actions>
      <button class="btn btn-ghost" @click="store.cancelEvict()">
        {{ $t('tabEvictDialog.keepItOpen') }}
      </button>
      <button class="btn btn-destructive" @click="store.confirmEvict()">
        {{ $t('tabEvictDialog.closeAndOpen') }}
      </button>
    </template>
  </DialogShell>
</template>
