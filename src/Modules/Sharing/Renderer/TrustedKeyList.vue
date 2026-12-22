<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import SidebarNoMatches from '../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import { foundRecipients } from './foundRecipients'
import type { SharingStore } from './SharingStore'
import TrustedKeyRow from './TrustedKeyRow.vue'

const props = withDefaults(defineProps<{ store: SharingStore; query?: string }>(), { query: '' })
const emit = defineEmits<{ editing: [isEditing: boolean]; clearSearch: [] }>()
const ownQuery = ref('')
const search = computed(() => props.query || ownQuery.value)
const shown = computed(() => foundRecipients(props.store.trusted, { query: search.value }))

function clearSearch(): void {
  ownQuery.value = ''
  emit('clearSearch')
}

onMounted(() => props.store.refreshTrusted())
// The list is read again once a key was named or let go.
watch(
  () => props.store.pendingKey === null && props.store.pendingRemoval === null,
  (isSettled) => {
    if (isSettled) void props.store.refreshTrusted()
  }
)
</script>

<template>
  <div class="trusted-list">
    <div v-if="!query && store.trusted.length > 5" class="keys-head">
      <span class="field-search">
        <AppIcon name="search" />
        <input
          v-model="ownQuery"
          type="search"
          :placeholder="$t('trustedKeysDialog.searchKeys', { count: store.trusted.length })"
          spellcheck="false"
          :aria-label="$t('share.trustedKeysDialog.searchTrustedKeys')"
        />
        <button
          v-if="ownQuery"
          type="button"
          :aria-label="$t('share.trustedKeysDialog.clearSearch')"
          @click="ownQuery = ''"
        >
          <AppIcon name="x" />
        </button>
      </span>
    </div>
    <SidebarNoMatches v-if="!shown.length && search" @clear="clearSearch" />
    <ul v-else class="keys">
      <TrustedKeyRow
        v-for="trusted in shown"
        :key="trusted.fingerprint"
        :entry="trusted"
        :is-just-added="store.lastAdded === trusted.fingerprint"
        @editing="emit('editing', $event)"
        @rename="store.renameTrusted(trusted.fingerprint, $event)"
        @email="store.keepEmail(trusted.fingerprint, $event)"
        @copy="store.copyFingerprint(trusted.fingerprint)"
        @remove="store.askRemoval(trusted)"
      />
    </ul>
  </div>
</template>

<style scoped src="./Styles/TrustedKeysDialog.css"></style>
