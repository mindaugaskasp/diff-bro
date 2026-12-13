<script setup>
import { computed } from 'vue'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { languageOf } from '../../../Modules/Snippets/renderer'
import { useToolsStore } from '../../../App/Renderer/useToolsStore'
import { useHomeActions } from '../../../App/Renderer/useHomeActions'
import { sidebarRecent } from '../../../Shared/Ui/sidebarRecent'
import { rowKind } from '../../../Shared/Ui/rowKind'
import { namedTools, toolHue } from '../../../Modules/TextTools/renderer'
import { ageOf } from '../../../Shared/Ui/ageOf'
import { t } from '../../../Shared/Ui/t'
import AppIcon from '../../../Shared/Ui/AppIcon.vue'
import HomeDeleteButton from './HomeDeleteButton.vue'

const props = defineProps({ search: { type: String, default: '' } })

const vault = useVaultStore()
const snippets = useSnippetStore()
const toolsStore = useToolsStore()
const { openItem } = useHomeActions()

const QUICK_TOOLS = 4
const MAX_PINS = 6
const q = computed(() => props.search.trim().toLowerCase())
const matches = (item) => !q.value || item.name.toLowerCase().includes(q.value)

const typeOf = (kind, entry) => (kind === 'snippet' ? languageOf(entry) : entry.format)

const fromEntry = (kind, entry) => ({
  kind,
  id: entry.id,
  name: entry.name,
  hue: kind,
  icon: rowKind(typeOf(kind, entry)).icon,
  tags: entry.tags ?? []
})
const tools = computed(() => namedTools(toolsStore.rows, t))
const toolItem = (tool) => ({
  kind: 'tool',
  id: tool.id,
  name: tool.name,
  action: tool.action,
  hue: toolHue(tool.id),
  icon: tool.icon
})

const pinned = computed(() =>
  [
    ...vault
      .activeDiffs()
      .filter((e) => e.favorite)
      .map((e) => fromEntry(e.from ? 'received' : 'diff', e)),
    ...snippets.entries.filter((e) => e.favorite).map((e) => fromEntry('snippet', e)),
    ...tools.value.filter((tool) => tool.isPinned).map(toolItem)
  ]
    .filter(matches)
    .slice(0, MAX_PINS)
)
const recent = computed(() =>
  sidebarRecent({ diffs: vault.activeDiffs(), snippets: snippets.entries, now: vault.now })
    .map((group) => ({
      ...group,
      items: group.items
        .map((item) => ({ ...fromEntry(item.kind, item.entry), at: item.at }))
        .filter(matches)
    }))
    .filter((group) => group.items.length)
)
const quick = computed(() =>
  q.value ? [] : namedTools(toolsStore.leadingRows(QUICK_TOOLS), t).map(toolItem)
)
const KIND_KEY = {
  diff: 'homePanel.kind.diff',
  received: 'homePanel.kind.received',
  snippet: 'homePanel.kind.snippet'
}
const metaOf = (item) => [t(KIND_KEY[item.kind]), ...item.tags].join(' · ')
const isEmpty = computed(() => !pinned.value.length && !recent.value.length && !quick.value.length)
</script>

<template>
  <div class="home">
    <section v-if="pinned.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.pinned') }}</h3>
      <div class="home-grid">
        <div v-for="item in pinned" :key="`${item.kind}-${item.id}`" class="home-item home-pin">
          <button type="button" class="tile" :data-tip="item.name" @click="openItem(item)">
            <span class="glyph-well" :data-hue="item.hue"><AppIcon :name="item.icon" /></span>
            <span class="row-2-name">{{ item.name }}</span>
          </button>
          <HomeDeleteButton v-if="item.kind !== 'tool'" :item="item" />
        </div>
      </div>
    </section>

    <section v-if="recent.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.recent') }}</h3>
      <template v-for="group in recent" :key="group.key">
        <h4 class="home-day">{{ $t(group.labelKey) }}</h4>
        <div v-for="item in group.items" :key="`${item.kind}-${item.id}`" class="home-item">
          <button type="button" class="row-2 home-row" @click="openItem(item)">
            <span class="glyph-well" :data-hue="item.hue"><AppIcon :name="item.icon" /></span>
            <span class="row-2-text">
              <span class="row-2-name">{{ item.name }}</span>
              <span class="row-2-meta">{{ metaOf(item) }}</span>
            </span>
            <span class="home-age">{{ ageOf(item.at) }}</span>
          </button>
          <HomeDeleteButton :item="item" />
        </div>
      </template>
    </section>

    <section v-if="quick.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.quickTools') }}</h3>
      <div class="home-grid">
        <button
          v-for="item in quick"
          :key="item.id"
          type="button"
          class="tile"
          @click="openItem(item)"
        >
          <span class="glyph-well" :data-hue="item.hue"><AppIcon :name="item.icon" /></span>
          <span class="row-2-name">{{ item.name }}</span>
        </button>
      </div>
    </section>

    <p v-if="isEmpty" class="home-empty">
      {{ q ? $t('homePanel.noSearchResults') : $t('homePanel.nothingMatches') }}
    </p>
  </div>
</template>

<style scoped src="./styles/HomePanel.css"></style>
