<script setup lang="ts">
import { computed } from 'vue'
import type { TabsStore } from '../Store/TabsStore'
import { useNamedStrip } from '../Strip/useNamedStrip'

// The open tab's whole name, for the top bar while the tabs are a column.
const props = defineProps<{ store: TabsStore }>()
const named = useNamedStrip(props.store)
const name = computed(
  () => named.value.find((each) => each.tab.id === props.store.activeId)?.label ?? ''
)
</script>

<template>
  <span class="open-tab-name" :data-tip="name">{{ name }}</span>
</template>

<style scoped src="../Styles/OpenTabName.css"></style>
