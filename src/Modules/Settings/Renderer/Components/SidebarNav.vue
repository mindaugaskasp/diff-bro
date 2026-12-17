<script setup lang="ts">
// The sidebar's five places as one segmented control (#144, #263), in a fixed order.
import { computed, nextTick, useTemplateRef } from 'vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { useSidebarNavKeys } from '../../../../Shared/Ui/Keyboard/useSidebarNavKeys'
import type { SettingsStore } from '../SettingsStore'

// How many wait in a place, such as proposals in Snippets and Diffs.
const props = defineProps<{
  store: SettingsStore
  waiting: Readonly<Partial<Record<string, number>>>
}>()

const PLACES = [
  { id: 'home', icon: 'home', labelKey: 'sidebarNav.home' },
  { id: 'diffs', icon: 'diff', labelKey: 'sidebarNav.diffs' },
  { id: 'snippets', icon: 'code', labelKey: 'sidebarNav.snippets' },
  { id: 'tools', icon: 'grid', labelKey: 'sidebarNav.tools' },
  { id: 'keys', icon: 'key', labelKey: 'sidebarNav.keys' }
] as const

const nav = useTemplateRef<HTMLElement>('nav')
const options = computed(() =>
  PLACES.map((place) => {
    const label = t(place.labelKey)
    const count = props.waiting[place.id] ?? 0
    if (count === 0) return { ...place, label }
    const badgeLabel = t('sidebarNav.waiting', { place: label, n: count })
    return { ...place, label, badge: count, badgeLabel }
  })
)
const panel = computed({
  get: (): string => props.store.sidebarPanel,
  set: (id: string): void => {
    props.store.setSidebarPanel(id)
  }
})

async function selectByKey(id: string): Promise<void> {
  panel.value = id
  await nextTick()
  nav.value?.querySelector<HTMLElement>(`[data-value="${id}"]`)?.focus()
}
const onKeydown = useSidebarNavKeys(
  computed(() => PLACES.map((place) => place.id)),
  panel,
  (id) => void selectByKey(id)
)
</script>

<template>
  <nav ref="nav" class="sidebar-nav band" :aria-label="$t('sidebarNav.label')" @keydown="onKeydown">
    <SegmentedControl v-model:picked="panel" :options="options" is-compact has-picked-name />
  </nav>
</template>

<style scoped src="../Styles/SidebarNav.css"></style>
