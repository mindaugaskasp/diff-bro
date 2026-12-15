<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { LanStore } from './LanStore'
import NotificationList from './NotificationList.vue'

const props = defineProps<{ store: LanStore }>()

const EDGE_GAP = 8
const trigger = ref<HTMLElement | null>(null)
const count = computed(() => props.store.offers.length + props.store.liveRequests().length)
const place = computed(() => {
  if (!props.store.isBellOpen || !trigger.value) return null
  const box = trigger.value.getBoundingClientRect()
  return { right: Math.max(EDGE_GAP, window.innerWidth - box.right), top: box.bottom + 6 }
})
</script>

<template>
  <button
    v-if="store.isBellShown()"
    ref="trigger"
    type="button"
    class="btn btn-sm btn-square bell"
    data-testid="lan-bell"
    :aria-label="$t('lan.bell.label', count)"
    :data-tip="$t('lan.bell.title')"
    :aria-expanded="store.isBellOpen"
    @click="store.toggleBell()"
  >
    <AppIcon :name="store.isSilenced() ? 'bell-off' : 'bell'" />
    <span v-if="count" class="badge">{{ count }}</span>
  </button>
  <Teleport to="body">
    <div v-if="place" class="ctx-backdrop" @pointerdown="store.closeBell()">
      <NotificationList
        :store="store"
        :style="{ right: `${place.right}px`, top: `${place.top}px` }"
      />
    </div>
  </Teleport>
</template>

<style scoped src="./Styles/NotificationBell.css"></style>
