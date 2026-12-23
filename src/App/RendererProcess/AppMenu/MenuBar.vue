<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import MenuList from '../../../Shared/Ui/Menu/MenuList.vue'
import type { MenuRow } from '../../../Shared/Ui/Menu/MenuRow'
import { useMenubarKeys } from '../../../Shared/Ui/Menu/useMenubarKeys'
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

const bar = useTemplateRef<HTMLElement>('bar')
const { onKeydown, windowListeners } = useMenubarKeys({
  bar: () => bar.value,
  openId: () => openId.value,
  open: (id) => {
    openId.value = id
  }
})
onMounted(async () => {
  window.addEventListener('keydown', windowListeners.keydown)
  window.addEventListener('keyup', windowListeners.keyup)
  window.addEventListener('pointerdown', windowListeners.pointerdown)
  window.addEventListener('blur', windowListeners.blur)
  isPackaged.value = await window.api.isPackaged()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', windowListeners.keydown)
  window.removeEventListener('keyup', windowListeners.keyup)
  window.removeEventListener('pointerdown', windowListeners.pointerdown)
  window.removeEventListener('blur', windowListeners.blur)
})
</script>

<template>
  <nav
    ref="bar"
    class="menubar band"
    role="menubar"
    :aria-label="$t('menuBar.label')"
    data-tour="menubar"
    @keydown="onKeydown"
  >
    <div v-for="(menu, place) in menus" :key="menu.id" class="menu" role="none">
      <button
        class="btn btn-sm"
        :class="{ active: openId === menu.id }"
        role="menuitem"
        :data-menu="menu.id"
        :tabindex="place === 0 ? 0 : -1"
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
