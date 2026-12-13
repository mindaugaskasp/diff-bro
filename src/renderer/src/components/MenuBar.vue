<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { buildMenus } from '../../../App/Renderer/buildMenus'
import { useCommands } from '../../../App/Renderer/useCommands'
import MenuList from '../../../Shared/Ui/MenuList.vue'

// The menu strip for Windows/Linux (macOS keeps the native bar); mirrors the hidden
// app menu, which still binds the accelerators.
const { runFromMenu: run } = useCommands()
// Computed, not called once: the labels come from t(), so switching language
// has to rebuild the list rather than leave the old strings on screen.
const menus = computed(() => buildMenus(run))
const open = ref(null)
// DevTools is dev-only; hidden in packaged builds.
const isPackaged = ref(true)

function close() {
  open.value = null
}

function activate(item) {
  close()
  item.run()
}

function onKeydown(e) {
  if (e.key === 'Escape') close()
}
onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  isPackaged.value = await window.api.isPackaged()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <nav class="menubar band" data-tour="menubar">
    <div v-for="menu in menus" :key="menu.id" class="menu">
      <button
        class="btn btn-sm"
        :class="{ active: open === menu.id }"
        aria-haspopup="menu"
        :aria-expanded="open === menu.id"
        @click="open = open === menu.id ? null : menu.id"
        @mouseenter="open && (open = menu.id)"
      >
        {{ menu.label }}
      </button>
      <MenuList
        v-if="open === menu.id"
        :items="menu.items"
        :is-packaged="isPackaged"
        @pick="activate"
      />
    </div>
  </nav>
  <!-- Click-catcher: clicking anywhere closes the
       open menu without dimming the app behind it. -->
  <div v-if="open" class="menu-backdrop" @click="close" @contextmenu.prevent="close" />
</template>

<style scoped src="./styles/MenuBar.css"></style>
