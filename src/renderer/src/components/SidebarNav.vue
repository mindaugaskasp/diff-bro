<script setup>
// The sidebar's five places as one segmented control (#144, #263), in a fixed order.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { useSidebarNavKeys } from '../../../Shared/Ui/useSidebarNavKeys'
import { useClaudeStore } from '../../../App/Renderer/useClaudeStore'
import SegmentedControl from '../../../Shared/Ui/SegmentedControl.vue'

const PLACES = [
  { id: 'home', icon: 'home', labelKey: 'sidebarNav.home' },
  { id: 'diffs', icon: 'diff', labelKey: 'sidebarNav.diffs' },
  { id: 'snippets', icon: 'code', labelKey: 'sidebarNav.snippets' },
  { id: 'tools', icon: 'grid', labelKey: 'sidebarNav.tools' },
  { id: 'keys', icon: 'key', labelKey: 'sidebarNav.keys' }
]

const { t } = useI18n()
const settings = useSettingsStore()
const el = ref(null)
const claude = useClaudeStore()
onMounted(() => claude.loadInbox())
// Claude's proposals wait in Snippets and Diffs, and the segment says how many.
const waiting = computed(() => ({
  snippets: claude.snippetProposals().length,
  diffs: claude.diffProposals().length
}))
const options = computed(() =>
  PLACES.map((p) => {
    const label = t(p.labelKey)
    const n = waiting.value[p.id] ?? 0
    return n
      ? { ...p, label, badge: n, badgeLabel: t('sidebarNav.waiting', { place: label, n }) }
      : { ...p, label }
  })
)
const panel = computed({
  get: () => settings.sidebarPanel,
  set: (id) => settings.setSidebarPanel(id)
})

async function selectByKey(id) {
  panel.value = id
  await nextTick()
  el.value?.querySelector(`[data-value="${id}"]`)?.focus()
}
const onKeydown = useSidebarNavKeys(
  computed(() => PLACES.map((p) => p.id)),
  panel,
  selectByKey
)
</script>

<template>
  <nav ref="el" class="sidebar-nav band" :aria-label="$t('sidebarNav.label')" @keydown="onKeydown">
    <SegmentedControl v-model:picked="panel" :options="options" is-compact />
  </nav>
</template>

<style scoped src="./styles/SidebarNav.css"></style>
