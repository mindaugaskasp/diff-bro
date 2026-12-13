<script setup>
// The "External diffs" section: diffs shared by others, each signed by its sender.
import { computed } from 'vue'
import { useDiffRows } from '../../../App/Renderer/useDiffRows'
import { DIFF_GROUPS } from '../../../App/Renderer/diffGroups'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import SavedDiffRow from './SavedDiffRow.vue'
import { provideRowReorder } from '../../../Shared/Ui/provideRowReorder'
import SectionHeader from '../../../Shared/Ui/SectionHeader.vue'
import { MOD } from '../../../Shared/Ui/mod'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import { useShareStore } from '../../../App/Renderer/useShareStore'
import { useNewRowMarker } from '../../../Shared/Ui/useNewRowMarker'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { t } from '../../../Shared/Ui/t'

const props = defineProps({
  search: { type: String, default: '' },
  /** @type {import('vue').PropType<string[]>} */
  tags: { type: Array, default: () => [] }
})

const vault = useVaultStore()
const { rows } = useDiffRows(() => props, DIFF_GROUPS.received)
const ui = useUiStore()
const share = useShareStore()

const reorder = provideRowReorder((group, from, to) =>
  ui.markMovedRow(vault.reorder(group, from, to))
)
const hasImported = computed(() => vault.receivedDiffs().length > 0)

// The mirror of SavedDiffsSection: this one owns a marked diff only when it
// came from someone else, so the two never both retire the same mark.
useNewRowMarker({
  markedId: () => ui.lastCreatedRowId,
  locate: (id) => {
    if (rows.value.some((r) => r.entry.id === id)) return 'visible'
    return vault.receivedDiffs().some((e) => e.id === id) ? 'filtered' : 'elsewhere'
  },
  retire: () => ui.clearNewRow(ui.lastCreatedRowId),
  onHidden: (id) =>
    useDiffStore().showNotice(
      t('newRow.hiddenByFilter', {
        name: vault.receivedDiffs().find((e) => e.id === id)?.name ?? ''
      })
    )
})

// Expand the section, then run the import flow.
function startImport() {
  share.importShared()
}
</script>

<template>
  <section class="sidebar-section">
    <SectionHeader :title="$t('externalDiffsSection.externalDiffs')" :count="rows.length">
      <template v-if="$slots.title" #title><slot name="title" /></template>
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
      <p v-if="!hasImported" class="empty">
        <AppIcon name="inbox" /> {{ $t('externalDiffsSection.empty') }}
      </p>

      <ul v-else class="rows" :class="{ reordering: reorder.isReordering.value }">
        <!-- Filtered to nothing has to say so; a blank box reads as broken. -->
        <li v-if="!rows.length" class="empty small">
          {{ $t('externalDiffsSection.noSharedDiffsMatchTry') }}
        </li>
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

<style scoped src="./styles/ExternalDiffsSection.css"></style>
