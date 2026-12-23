<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../Icons/AppIcon.vue'
import type { MenuRow } from './MenuRow'

defineOptions({ name: 'MenuList' })
withDefaults(
  defineProps<{ items: readonly MenuRow[]; isPackaged?: boolean; isFlyout?: boolean }>(),
  {
    isPackaged: true,
    isFlyout: false
  }
)
const emit = defineEmits<{ pick: [row: MenuRow] }>()
const openSub = ref<number | null>(null)
</script>

<template>
  <div class="dropdown" :class="{ flyout: isFlyout }" role="menu">
    <template v-for="(row, place) in items" :key="place">
      <template v-if="!(row.devOnly && isPackaged)">
        <div v-if="row.sep" class="sep" role="separator" />
        <div v-else-if="row.info" class="item info" role="presentation">{{ row.label }}</div>
        <div v-else-if="row.items" class="submenu" role="none" @mouseenter="openSub = place">
          <button
            class="item"
            role="menuitem"
            aria-haspopup="menu"
            :aria-expanded="openSub === place"
            @click="openSub = openSub === place ? null : place"
          >
            <span>{{ row.label }}</span>
            <AppIcon class="arrow" name="chevron-right" />
          </button>
          <MenuList
            v-if="openSub === place"
            :items="row.items"
            :is-packaged="isPackaged"
            is-flyout
            @pick="emit('pick', $event)"
          />
        </div>
        <button
          v-else
          class="item"
          role="menuitem"
          @click="emit('pick', row)"
          @mouseenter="openSub = null"
        >
          <span>{{ row.label }}</span>
          <kbd v-if="row.keys">{{ row.keys }}</kbd>
        </button>
      </template>
    </template>
  </div>
</template>

<style scoped src="./Styles/MenuList.css"></style>
