<script setup>
// The "Saved diffs" group: your own encrypted, auto-expiring (or kept) diffs.
import { tabsFullText } from '../../../Modules/Tabs/renderer'
import { computed } from 'vue'
import { useDiffRows } from '../../../App/Renderer/useDiffRows'
import { DIFF_GROUPS } from '../../../App/Renderer/diffGroups'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import SavedDiffRow from '../../../App/Renderer/SavedDiffRow.vue'
import TagTree from '../../../App/Renderer/TagTree.vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { provideRowReorder } from '../../../Shared/Ui/provideRowReorder'
import SectionHeader from '../../../Shared/Ui/SectionHeader.vue'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import { useNewRowMarker } from '../../../Shared/Ui/useNewRowMarker'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { t } from '../../../Shared/Ui/t'

const props = defineProps({
  search: { type: String, default: '' },
  /** @type {import('vue').PropType<string[]>} */
  tags: { type: Array, default: () => [] }
})

defineEmits(['manageTag'])
const tabs = useTabsStore()
const vault = useVaultStore()
const snippets = useSnippetStore()
const { rows, items, filtering } = useDiffRows(() => props, DIFF_GROUPS.own)
const ui = useUiStore()

// The section in the group key confines a drag to it; the store group is the order.
const storeGroup = (entry) => DIFF_GROUPS.own[entry.favorite ? 0 : 1]
const groupOf = (entry, section) => `${storeGroup(entry)}|${section}`
const indexOf = (entry) => vault[storeGroup(entry)]().findIndex((row) => row.id === entry.id)
const reorder = provideRowReorder((group, from, to) =>
  ui.markMovedRow(vault.reorder(group.split('|')[0], from, to))
)
const hasOwn = computed(() => vault.activeDiffs().some((e) => !e.from))

// This section owns a marked diff only if it is one of yours; an imported one
// belongs to ExternalDiffsSection, which arms its own timer for it.
useNewRowMarker({
  markedId: () => ui.lastCreatedRowId,
  locate: (id) => {
    if (rows.value.some((r) => r.entry.id === id)) return 'visible'
    return vault.activeDiffs().some((e) => e.id === id && !e.from) ? 'filtered' : 'elsewhere'
  },
  retire: () => ui.clearNewRow(ui.lastCreatedRowId),
  onHidden: (id) =>
    useDiffStore().showNotice(
      t('newRow.hiddenByFilter', { name: vault.activeDiffs().find((e) => e.id === id)?.name ?? '' })
    )
})
</script>

<template>
  <section class="sidebar-section">
    <SectionHeader :title="$t('savedDiffsSection.savedDiffs')" :count="rows.length">
      <template v-if="$slots.title" #title><slot name="title" /></template>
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
          @click.stop="tabs.newTab({ paste: true })"
        >
          <AppIcon name="plus" />
        </button>
      </template>
    </SectionHeader>

    <div class="section-body">
      <slot name="lead" />
      <div v-if="!hasOwn" class="empty empty-cta">
        <p><AppIcon name="inbox" /> {{ $t('savedDiffsSection.empty') }}</p>
        <button
          class="btn btn-primary btn-sm"
          :disabled="!tabs.canAdd"
          @click.stop="tabs.newTab({ paste: true })"
        >
          <AppIcon name="plus" /> {{ $t('savedDiffsSection.newComparisonCta') }}
        </button>
      </div>
      <!-- Filtered to nothing has to say so; a blank box reads as broken. -->
      <p v-else-if="!items.length" class="empty small">
        {{ $t('savedDiffsSection.noSavedDiffsMatchTry') }}
      </p>
      <TagTree
        v-else
        :items="items"
        panel="diffs"
        :is-searching="filtering"
        :scope="tags[0] ?? ''"
        :color-of="snippets.colorOf"
        :class="{ reordering: reorder.isReordering.value }"
        @manage="$emit('manageTag', $event)"
      >
        <template #row="{ item, section }">
          <SavedDiffRow :entry="item" :group="groupOf(item, section)" :index="indexOf(item)" />
        </template>
      </TagTree>
    </div>
  </section>
</template>

<style scoped src="./styles/SavedDiffsSection.css"></style>
