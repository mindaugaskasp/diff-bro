<script setup lang="ts">
// The "External diffs" section: diffs shared by others, each signed by its sender.
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { provideRowReorder } from '../../../Shared/Ui/Row/provideRowReorder'
import SectionHeader from '../../../Shared/Ui/Sidebar/SectionHeader.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useNewRowMarker } from '../../../Shared/Ui/Row/useNewRowMarker'
import { DIFF_GROUPS } from './diffGroups'
import SavedDiffRow from './SavedDiffRow.vue'
import { useDiffRows } from './useDiffRows'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useShareStore } from '../Sharing/useShareStore'
import { useUiStore } from '../Window/useUiStore'
import SidebarNoMatches from '../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import { useVaultStore } from './useVaultStore'

const props = withDefaults(defineProps<{ search?: string; tags?: readonly string[] }>(), {
  search: '',
  tags: () => []
})
const slots = defineSlots<{ title?: () => unknown }>()

const vault = useVaultStore()
const { rows } = useDiffRows(() => props, DIFF_GROUPS.received)
const shell = useUiStore()
const share = useShareStore()

const reorder = provideRowReorder((group, from, target) => {
  const moved = vault.reorder(group, from, target)
  if (moved !== null) shell.markMovedRow(moved)
})
const hasImported = computed(() => vault.receivedDiffs().length > 0)

// The mirror of SavedDiffsSection: this one owns a marked diff only when it
// came from someone else, so the two never both retire the same mark.
useNewRowMarker({
  markedId: () => shell.lastCreatedRowId,
  locate: (id) => {
    if (rows.value.some((row) => row.entry.id === id)) return 'visible'
    return vault.receivedDiffs().some((entry) => entry.id === id) ? 'filtered' : 'elsewhere'
  },
  // The marker cancels this timer whenever the mark changes, so it is still ours.
  retire: () => {
    shell.lastCreatedRowId = null
  },
  onHidden: (id) => {
    for (const { name } of vault.receivedDiffs().filter((entry) => entry.id === id))
      useDiffStore().showNotice(t('newRow.hiddenByFilter', { name }))
  }
})

const startImport = (): void => void share.importShared()
</script>

<template>
  <section class="sidebar-section">
    <SectionHeader :title="$t('externalDiffsSection.externalDiffs')" :count="rows.length">
      <template v-if="slots.title" #title><slot name="title" /></template>
      <template #actions>
        <button
          class="btn btn-icon"
          :data-tip="$t('externalDiffsSection.importTip', { mod: MOD })"
          :aria-label="$t('externalDiffsSection.importASharedDiff')"
          @click.stop="startImport"
        >
          <AppIcon name="plus" />
        </button>
      </template>
    </SectionHeader>
    <div class="section-body">
      <template v-if="!hasImported">
        <p class="empty-note"><AppIcon name="inbox" /> {{ $t('externalDiffsSection.empty') }}</p>
        <div class="empty-cta">
          <button class="btn btn-primary btn-sm" @click.stop="startImport">
            <AppIcon name="plus" /> {{ $t('externalDiffsSection.importCta') }}
          </button>
        </div>
      </template>

      <ul v-else class="rows" :class="{ reordering: reorder.isReordering.value }">
        <!-- Filtered to nothing has to say so; a blank box reads as broken. -->
        <li v-if="!rows.length && tags.length" class="empty small">
          {{ $t('externalDiffsSection.noSharedDiffsMatchTry') }}
        </li>
        <li v-else-if="!rows.length"><SidebarNoMatches @clear="shell.sidebarQuery = ''" /></li>
        <SavedDiffRow
          v-for="row in rows"
          :key="row.entry.id"
          :entry="row.entry"
          :group="row.group"
          :index="row.index"
        />
      </ul>
    </div>
  </section>
</template>

<style scoped src="./Styles/ExternalDiffsSection.css"></style>
