<script setup>
// Closing a tab is the only way paste-mode text can be lost, so an unsaved
// comparison confirms before it goes. A bulk close asks once and counts, rather
// than stacking one dialog per tab.
import { computed } from 'vue'
import { useTabsStore } from '../stores/tabsStore'
import { tabLabel } from '../utils/tabs'
import { closePromptKeys } from '../utils/tabClosePrompt'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'

const tabs = useTabsStore()

const pending = computed(() =>
  (tabs.pendingClose ?? []).map((id) => tabs.tabs.find((t) => t.id === id)).filter(Boolean)
)
// Only the unsaved ones are at risk — the rest close either way, so naming them
// would overstate what is being decided.
const risky = computed(() => pending.value.filter((t) => tabs.unsaved(t)))
const many = computed(() => risky.value.length > 1)
const keys = computed(() => closePromptKeys(risky.value))
// The label, not the derived title — a name the reader typed IS its name.
const only = computed(() => (risky.value.length ? tabLabel(risky.value[0]) : 'this comparison'))
</script>

<template>
  <DialogShell
    :width="many ? '400px' : '340px'"
    :title="$t(keys.titleKey)"
    :is-closable="false"
    @close="tabs.cancelClose()"
  >
    <p v-if="many" class="dialog-note">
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
          ><strong>“{{ only }}”</strong></template
        >
      </i18n-t>
    </p>
    <ul v-if="many" class="risk-list">
      <li v-for="tab in risky" :key="tab.id">{{ tabLabel(tab) }}</li>
    </ul>
    <template #actions>
      <button class="btn btn-destructive" @click="tabs.confirmClose()">
        {{ many ? $t('tabCloseDialog.closeThem') : $t('tabCloseDialog.closeIt') }}
      </button>
      <button class="btn btn-ghost" @click="tabs.cancelClose()">
        {{ many ? $t('tabCloseDialog.keepThemOpen') : $t('tabCloseDialog.keepItOpen') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./styles/TabCloseDialog.css"></style>
