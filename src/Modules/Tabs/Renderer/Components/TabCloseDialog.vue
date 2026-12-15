<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { closePromptKeys } from '../../Domain/Closing/closePromptKeys'
import { tabLabel } from '../../Domain/Name/tabLabel'
import type { TabsStore } from '../Store/TabsStore'

// Closing a tab is the one way pasted text is lost, so unsaved work is
// asked about before it goes. A whole set is asked about once, counted.
const props = defineProps<{ store: TabsStore }>()

const pending = computed(() =>
  props.store.tabs.filter((tab) => props.store.pendingClose?.includes(tab.id))
)
// Only the unsaved ones are at risk: the rest close either way.
const risky = computed(() => pending.value.filter((tab) => props.store.isUnsaved(tab)))
const isMany = computed(() => risky.value.length > 1)
const keys = computed(() => closePromptKeys(risky.value))
</script>

<template>
  <DialogShell
    :width="isMany ? '400px' : '340px'"
    :title="$t(keys.titleKey)"
    :is-closable="false"
    @close="store.cancelClose()"
  >
    <p v-if="isMany" class="dialog-note">
      <i18n-t :keypath="keys.bodyKey" tag="span">
        <template #count>{{ pending.length }}</template>
        <template #risky
          ><strong>{{ risky.length }}</strong></template
        >
      </i18n-t>
    </p>
    <p v-else class="dialog-note">
      <i18n-t :keypath="keys.bodyKey" tag="span">
        <template #name
          ><strong>“{{ tabLabel(risky[0]) }}”</strong></template
        >
      </i18n-t>
    </p>
    <ul v-if="isMany" class="risk-list">
      <li v-for="tab in risky" :key="tab.id">{{ tabLabel(tab) }}</li>
    </ul>
    <template #actions>
      <button class="btn btn-ghost" @click="store.cancelClose()">
        {{ isMany ? $t('tabCloseDialog.keepThemOpen') : $t('tabCloseDialog.keepItOpen') }}
      </button>
      <button class="btn btn-destructive" @click="store.confirmClose()">
        {{ isMany ? $t('tabCloseDialog.closeThem') : $t('tabCloseDialog.closeIt') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="../Styles/TabCloseDialog.css"></style>
