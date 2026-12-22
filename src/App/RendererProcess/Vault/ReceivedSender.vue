<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { countdownClock } from './countdownClock'
import { diffLifetime } from './diffLifetime'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useVaultStore } from './useVaultStore'

const tabs = useTabsStore()
const vault = useVaultStore()

function lifeOf(expiresAt: number | null): { state: string; text: string; isUrgent: boolean } {
  const { state, textKey, remaining } = diffLifetime(expiresAt, countdownClock.value)
  return {
    state,
    text: textKey ? t(textKey, { ...remaining }) : '',
    isUrgent: state === 'soon' || state === 'expired'
  }
}

const received = computed(() => {
  const openId = tabs.activeTab?.entryId
  const entry = vault.entries.find((saved) => saved.id === openId)
  return entry?.from ? { from: entry.from, life: lifeOf(entry.expiresAt) } : null
})
</script>

<template>
  <span v-if="received" class="received-sender" data-testid="received-sender">
    <span>{{ $t('savedDiffRow.from', { who: received.from }) }}</span>
    <span class="trust-mark" :data-tip="$t('savedDiffRow.verifiedTheSignatureMatchedA')">
      <AppIcon name="shield-check" />
    </span>
    <span v-if="received.life.isUrgent" class="state-chip" :class="received.life.state">
      {{ received.life.text }}
    </span>
    <span v-else-if="received.life.text">· {{ received.life.text }}</span>
  </span>
</template>

<style scoped src="./Styles/ReceivedSender.css"></style>
