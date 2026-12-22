<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import MenuList from '../../../Shared/Ui/Menu/MenuList.vue'
import type { MenuRow } from '../../../Shared/Ui/Menu/MenuRow'
import { buildMenus } from './buildMenus'
import { useCommands } from '../Command/useCommands'
import { useMenuLook } from './useMenuLook'

// The menu strip for Windows and Linux (macOS keeps the native bar); it mirrors
// the hidden app menu, which still binds the accelerators.
const { runFromMenu } = useCommands()
const look = useMenuLook()
// Computed, not built once: the labels come from t() and from what the window
// shows, so a language switch or a hidden sidebar has to rebuild them.
const menus = computed(() => buildMenus(runFromMenu, look.value))
const openId = ref<string | null>(null)
// DevTools is dev-only; hidden in packaged builds.
const isPackaged = ref(true)

function close(): void {
  openId.value = null
}

function activate(row: MenuRow): void {
  close()
  row.run?.()
}

function toggle(id: string): void {
  openId.value = openId.value === id ? null : id
}

function follow(id: string): void {
  if (openId.value !== null) openId.value = id
}

function onKeydown(event: Pick<KeyboardEvent, 'key'>): void {
  if (event.key === 'Escape') close()
}
onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  isPackaged.value = await window.api.isPackaged()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <nav class="menubar band" data-tour="menubar">
    <div v-for="menu in menus" :key="menu.id" class="menu">
      <button
        class="btn btn-sm"
        :class="{ active: openId === menu.id }"
        aria-haspopup="menu"
        :aria-expanded="openId === menu.id"
        @click="toggle(menu.id)"
        @mouseenter="follow(menu.id)"
      >
        {{ menu.label }}
      </button>
      <MenuList
        v-if="openId === menu.id"
        :items="menu.items"
        :is-packaged="isPackaged"
        @pick="activate"
      />
    </div>
  </nav>
  <!-- Click-catcher: clicking anywhere closes the open menu without dimming
       the app behind it. -->
  <div v-if="openId" class="menu-backdrop" @click="close" @contextmenu.prevent="close" />
</template>

<style scoped src="./Styles/MenuBar.css"></style>
