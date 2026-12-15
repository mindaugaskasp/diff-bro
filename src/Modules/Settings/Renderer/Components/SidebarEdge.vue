<script setup lang="ts">
// Shows and hides the sidebar from its edge (#144, Q13): a handle on the seam
// while it is open, a strip at the window's left edge while it is collapsed.
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../../Shared/Ui/Keyboard/mod'
import type { SettingsStore } from '../SettingsStore'

withDefaults(defineProps<{ store: SettingsStore; isCollapsed?: boolean }>(), {
  isCollapsed: false
})
const emit = defineEmits<{ resize: [pressed: PointerEvent] }>()
</script>

<template>
  <div v-if="isCollapsed" class="sidebar-strip">
    <button
      type="button"
      class="edge-pill strip-pill"
      :aria-label="$t('sidebarNav.show')"
      :data-tip="$t('sidebarNav.showTip', { mod: MOD })"
      @click="store.setSidebarCollapsed(false)"
    >
      <AppIcon name="chevron-right" />
    </button>
  </div>
  <template v-else>
    <!-- Widen only: narrower truncates every name without freeing space. -->
    <div
      class="usb-grip"
      role="separator"
      aria-orientation="vertical"
      :aria-label="$t('savedDiffs.dragToWidenTheSidebar')"
      @pointerdown="emit('resize', $event)"
    ></div>
    <button
      type="button"
      class="edge-pill sidebar-handle"
      :aria-label="$t('sidebarNav.hide')"
      :data-tip="$t('sidebarNav.hideTip', { mod: MOD })"
      @click="store.setSidebarCollapsed(true)"
    >
      <AppIcon name="chevron-left" />
    </button>
  </template>
</template>

<style scoped src="../Styles/SidebarEdge.css"></style>
