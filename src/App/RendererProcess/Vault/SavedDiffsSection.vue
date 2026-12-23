<script setup lang="ts">
// The "Saved diffs" group: your own encrypted, auto-expiring (or kept) diffs.
import { computed } from 'vue'
import { tabsFullText } from '../../../Modules/Tabs/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { provideRowReorder } from '../../../Shared/Ui/Row/provideRowReorder'
import SectionHeader from '../../../Shared/Ui/Sidebar/SectionHeader.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useNewRowMarker } from '../../../Shared/Ui/Row/useNewRowMarker'
import { DIFF_GROUPS } from './diffGroups'
import SavedDiffRow from './SavedDiffRow.vue'
import TagTree from '../Sidebar/TagTree.vue'
import { useDiffRows } from './useDiffRows'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'
import SidebarNoMatches from '../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import { useVaultStore } from './useVaultStore'
import type { TagManaging } from '../../../Shared/Ui/Sidebar/TagManaging'

type SavedEntry = ReturnType<ReturnType<typeof useVaultStore>['ownActive']>[number]

const props = withDefaults(defineProps<{ search?: string; tags?: readonly string[] }>(), {
  search: '',
  tags: () => []
})
defineEmits<{ manageTag: [managing: TagManaging] }>()
const slots = defineSlots<{ title?: () => unknown; lead?: () => unknown }>()

const tabs = useTabsStore()
const vault = useVaultStore()
const snippets = useSnippetStore()
const { rows, items, filtering } = useDiffRows(() => props, DIFF_GROUPS.own)
const shell = useUiStore()

// The section in the group key confines a drag to it; the store group is the order.
const storeGroup = (entry: SavedEntry): (typeof DIFF_GROUPS.own)[number] =>
  DIFF_GROUPS.own[entry.favorite ? 0 : 1]
const groupOf = (...[entry, section]: [SavedEntry, string]): string =>
  `${storeGroup(entry)}|${section}`
const places = computed(() => new Map(rows.value.map((row) => [row.entry.id, row.index])))
const reorder = provideRowReorder((group, from, onto) => {
  const moved = vault.reorder(group.replace(/\|.*/su, ''), from, onto)
  if (moved !== null) shell.markMovedRow(moved)
})
const hasOwn = computed(() => vault.activeDiffs().some((entry) => !entry.from))

// This section owns a marked diff only if it is one of yours; an imported one
// belongs to ExternalDiffsSection, which arms its own timer for it.
useNewRowMarker({
  markedId: () => shell.lastCreatedRowId,
  locate: (id) => {
    if (rows.value.some((row) => row.entry.id === id)) return 'visible'
    return vault.activeDiffs().some((entry) => entry.id === id && !entry.from)
      ? 'filtered'
      : 'elsewhere'
  },
  // The marker cancels this timer whenever the mark changes, so it is still ours.
  retire: () => {
    shell.lastCreatedRowId = null
  },
  onHidden: (id) => {
    for (const { name } of vault.activeDiffs().filter((entry) => entry.id === id))
      useDiffStore().showNotice(t('newRow.hiddenByFilter', { name }))
  }
})

const newComparison = (): void => void tabs.newTab({ paste: true })
</script>

<template>
  <section class="sidebar-section">
    <SectionHeader :title="$t('savedDiffsSection.savedDiffs')" :count="rows.length">
      <template v-if="slots.title" #title><slot name="title" /></template>
      <template #actions>
        <button
          class="btn btn-icon"
          :disabled="!tabs.canAdd"
          :data-tip="
            tabs.canAdd
              ? $t('savedDiffsSection.newComparisonTip')
              : $t('savedDiffsSection.closeOneFirst', { reason: tabsFullText(tabs.tabs) })
          "
          :aria-label="$t('savedDiffsSection.newComparisonFromPastedText')"
          @click.stop="newComparison"
        >
          <AppIcon name="plus" />
        </button>
      </template>
    </SectionHeader>

    <div class="section-body">
      <slot name="lead" />
      <template v-if="!hasOwn">
        <p class="empty-note"><AppIcon name="inbox" /> {{ $t('savedDiffsSection.empty') }}</p>
        <div class="empty-cta">
          <button
            class="btn btn-primary btn-sm"
            :disabled="!tabs.canAdd"
            @click.stop="newComparison"
          >
            <AppIcon name="plus" /> {{ $t('savedDiffsSection.newComparisonCta') }}
          </button>
        </div>
      </template>
      <!-- Filtered to nothing has to say so; a blank box reads as broken. -->
      <p v-else-if="!items.length && tags.length" class="empty small">
        {{ $t('savedDiffsSection.noSavedDiffsMatchTry') }}
      </p>
      <SidebarNoMatches v-else-if="!items.length" @clear="shell.sidebarQuery = ''" />
      <TagTree
        v-else
        :items="items"
        panel="diffs"
        :is-searching="filtering"
        :scope="tags[0] ?? ''"
        :color-of="snippets.colorOf"
        :kept="shell.lastCreatedRowId"
        :class="{ reordering: reorder.isReordering.value }"
        @manage="$emit('manageTag', $event)"
      >
        <template #row="{ item: entry, section, width }">
          <SavedDiffRow
            :entry="entry"
            :group="groupOf(entry, section)"
            :index="places.get(entry.id)"
            :section="section"
            :fit-width="width"
          />
        </template>
      </TagTree>
    </div>
  </section>
</template>

<style scoped src="./Styles/SavedDiffsSection.css"></style>
