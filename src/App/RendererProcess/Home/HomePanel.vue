<script setup lang="ts">
import { computed } from 'vue'
import { namedTools } from '../../../Modules/TextTools/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import { t } from '../../../Shared/Ui/Locale/t'
import HomeDeleteButton from './HomeDeleteButton.vue'
import { homePins } from './homePins'
import { type RecentTile, homeRecent } from './homeRecent'
import { homeToolTile } from './homeToolTile'
import { useHomeActions } from './useHomeActions'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useToolsStore } from '../TextTools/useToolsStore'
import { useVaultStore } from '../Vault/useVaultStore'

const props = withDefaults(defineProps<{ search?: string }>(), { search: '' })

const vault = useVaultStore()
const snippets = useSnippetStore()
const toolsStore = useToolsStore()
const { openItem } = useHomeActions()

const QUICK_TOOLS = 4
const KIND_KEY = {
  diff: 'homePanel.kind.diff',
  received: 'homePanel.kind.received',
  snippet: 'homePanel.kind.snippet'
} as const

const query = computed(() => props.search.trim().toLowerCase())
const pinned = computed(() =>
  homePins({
    diffs: vault.activeDiffs(),
    snippets: snippets.entries,
    tools: namedTools(toolsStore.rows, t),
    query: query.value
  })
)
const recent = computed(() =>
  homeRecent({
    diffs: vault.activeDiffs(),
    snippets: snippets.entries,
    now: vault.now,
    query: query.value
  })
)
const quick = computed(() =>
  query.value === '' ? namedTools(toolsStore.leadingRows(QUICK_TOOLS), t).map(homeToolTile) : []
)
const metaOf = (tile: RecentTile): string => [t(KIND_KEY[tile.kind]), ...tile.tags].join(' · ')
const isEmpty = computed(
  () => pinned.value.length === 0 && recent.value.length === 0 && quick.value.length === 0
)
</script>

<template>
  <div class="home">
    <section v-if="pinned.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.pinned') }}</h3>
      <div class="home-grid">
        <div v-for="tile in pinned" :key="`${tile.kind}-${tile.id}`" class="home-item home-pin">
          <button type="button" class="tile" :data-tip="tile.name" @click="openItem(tile)">
            <span class="glyph-well" :data-hue="tile.hue"><AppIcon :name="tile.icon" /></span>
            <span class="row-2-name">{{ tile.name }}</span>
          </button>
          <HomeDeleteButton v-if="tile.kind !== 'tool'" :tile="tile" />
        </div>
      </div>
    </section>

    <section v-if="recent.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.recent') }}</h3>
      <template v-for="day in recent" :key="day.key">
        <h4 class="home-day">{{ $t(day.labelKey) }}</h4>
        <div v-for="tile in day.tiles" :key="`${tile.kind}-${tile.id}`" class="home-item">
          <button type="button" class="row-2 home-row" @click="openItem(tile)">
            <span class="glyph-well" :data-hue="tile.hue"><AppIcon :name="tile.icon" /></span>
            <span class="row-2-text">
              <span class="row-2-name">{{ tile.name }}</span>
              <span class="row-2-meta">{{ metaOf(tile) }}</span>
            </span>
            <span class="home-age">{{ ageOf(tile.at) }}</span>
          </button>
          <HomeDeleteButton :tile="tile" />
        </div>
      </template>
    </section>

    <section v-if="quick.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.quickTools') }}</h3>
      <div class="home-grid">
        <button
          v-for="tile in quick"
          :key="tile.id"
          type="button"
          class="tile"
          @click="openItem(tile)"
        >
          <span class="glyph-well" :data-hue="tile.hue"><AppIcon :name="tile.icon" /></span>
          <span class="row-2-name">{{ tile.name }}</span>
        </button>
      </div>
    </section>

    <!-- Only a search empties Home: without one the quick tools are always there. -->
    <p v-if="isEmpty" class="home-empty">{{ $t('homePanel.noSearchResults') }}</p>
  </div>
</template>

<style scoped src="./Styles/HomePanel.css"></style>
