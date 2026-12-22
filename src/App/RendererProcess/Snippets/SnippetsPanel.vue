<script setup lang="ts">
// The Snippets sidebar section; filtering is useSnippetFilters, rows SnippetRow.
import { computed, watch } from 'vue'
import { hasMatchingTag, ownTags } from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { provideRowReorder } from '../../../Shared/Ui/Row/provideRowReorder'
import SectionHeader from '../../../Shared/Ui/Sidebar/SectionHeader.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useNewRowMarker } from '../../../Shared/Ui/Row/useNewRowMarker'
import { ProposalsGroup } from '../Claude/claudeViews'
import { useSnippetFilters } from './snippetComposables'
import SnippetRow from './SnippetRow.vue'
import SnippetsMoreMenu from './SnippetsMoreMenu.vue'
import TagTree from '../Sidebar/TagTree.vue'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSnippetStore } from './useSnippetStore'
import { useUiStore } from '../Window/useUiStore'
import SidebarNoMatches from '../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import type { TagManaging } from '../../../Shared/Ui/Sidebar/TagManaging'

type SnippetEntry = ReturnType<typeof useSnippetStore>['entries'][number]

const props = withDefaults(defineProps<{ search?: string; tags?: readonly string[] }>(), {
  search: '',
  tags: () => []
})
defineEmits<{ manageTag: [managing: TagManaging] }>()
const store = useSnippetStore()
const shell = useUiStore()

// Tag filtering and search live in the shell; this mirrors the query.
const { query, visibleFavorites, visibleOthers } = useSnippetFilters()
watch(
  () => props.search,
  (typed) => {
    query.value = typed
  },
  { immediate: true }
)
const byTag = (entries: SnippetEntry[]): SnippetEntry[] =>
  entries.filter((entry) => hasMatchingTag(entry.tags, props.tags))
// Favorites first; TagTree sorts them into sections.
const items = computed(() => [...byTag(visibleFavorites.value), ...byTag(visibleOthers.value)])
// A row's place is in the full store group, so a drop means the same thing
// whatever a filter hides; the section in the group key confines the drag to it.
const storeGroup = (entry: SnippetEntry): string => (entry.favorite ? 'favorites' : 'listed')
const groupOf = (...[entry, section]: [SnippetEntry, string]): string =>
  `${storeGroup(entry)}|${section}`
const placesIn = (members: readonly SnippetEntry[]): [string | undefined, number][] =>
  members.map((entry, index) => [entry.id, index])
const places = computed(
  () => new Map([...placesIn(store.favorites()), ...placesIn(store.others())])
)

const reorder = provideRowReorder((group, from, onto) => {
  const moved = store.reorder(group.replace(/\|.*/su, ''), from, onto)
  if (moved !== null) shell.markMovedRow(moved)
})

// A per-section count is worth the space only while a search or a tag filters.
const isFiltering = computed(() => Boolean(props.search.trim()) || props.tags.length > 0)

// Snippets have one section, so a row the store marks and this list does not
// show is filtered out.
function whereIs(id: string): 'visible' | 'filtered' | 'elsewhere' {
  if (items.value.some((entry) => entry.id === id)) return 'visible'
  return store.entries.some((entry) => entry.id === id) ? 'filtered' : 'elsewhere'
}
useNewRowMarker({
  markedId: () => shell.lastCreatedRowId,
  locate: whereIs,
  retire: () => {
    shell.lastCreatedRowId = null
  },
  onHidden: (id) => {
    for (const { name } of store.entries.filter((entry) => entry.id === id))
      useDiffStore().showNotice(t('newRow.hiddenByFilter', { name }))
  }
})

function newSnippet(): void {
  store.editingSnippet = { id: null }
}
</script>

<template>
  <section class="snippets-section sidebar-section" data-tour="snippets">
    <SectionHeader :title="$t('snippetsPanel.snippets')" :count="items.length">
      <template #actions>
        <button
          class="btn btn-icon"
          :data-tip="$t('snippetsPanel.new')"
          :aria-label="$t('snippetsPanel.newSnippet')"
          data-tour="snippet-new"
          @click.stop="newSnippet"
        >
          <AppIcon name="plus" />
        </button>
        <span class="more-wrap" @click.stop><SnippetsMoreMenu /></span>
      </template>
    </SectionHeader>

    <div class="section-body">
      <ProposalsGroup kind="snippet" />
      <div v-if="!store.entries.length" class="empty empty-cta">
        <p><AppIcon name="inbox" /> {{ $t('snippetsPanel.empty') }}</p>
        <button class="btn btn-primary btn-sm" @click.stop="newSnippet">
          <AppIcon name="plus" /> {{ $t('snippetsPanel.newSnippetCta') }}
        </button>
      </div>

      <template v-if="store.entries.length && !items.length">
        <p v-if="tags.length" class="empty small">
          {{ $t('snippetsPanel.noSnippetsMatchTryRemoving') }}
        </p>
        <SidebarNoMatches v-else @clear="shell.sidebarQuery = ''" />
      </template>
      <TagTree
        v-if="items.length"
        :items="items"
        panel="snippets"
        :is-searching="isFiltering"
        :scope="tags[0] ?? ''"
        :color-of="store.colorOf"
        :tags-of="ownTags"
        :kept="shell.lastCreatedRowId"
        :class="{ reordering: reorder.isReordering.value }"
        @manage="$emit('manageTag', $event)"
      >
        <template #row="{ item: entry, section, width }">
          <SnippetRow
            :entry="entry"
            :is-favorite="entry.favorite === true"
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

<style scoped src="./Styles/SnippetsPanel.css"></style>
