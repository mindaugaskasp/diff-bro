<script setup lang="ts">
import { computed } from 'vue'
import { namedTools } from '../../../Modules/TextTools/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { MATCH_CAP } from '../../../Shared/Ui/Search/matchCap'
import SidebarNoMatches from '../../../Shared/Ui/Sidebar/SidebarNoMatches.vue'
import { cappedDays } from './cappedDays'
import { homePins } from './homePins'
import { homeRecent } from './homeRecent'
import HomeRow from './HomeRow.vue'
import { useHomeActions } from './useHomeActions'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useToolsStore } from '../TextTools/useToolsStore'
import { useVaultStore } from '../Vault/useVaultStore'
import { useUiStore } from '../Window/useUiStore'

const props = withDefaults(defineProps<{ search?: string; tags?: readonly string[] }>(), {
  search: '',
  tags: () => []
})

const vault = useVaultStore()
const snippets = useSnippetStore()
const toolsStore = useToolsStore()
const shell = useUiStore()
const tabs = useTabsStore()
const { openItem } = useHomeActions()
const newComparison = (): void => void tabs.newTab({ paste: true })

const translate = (key: string): string => t(key)
const query = computed(() => props.search.trim().toLowerCase())
const pinned = computed(() =>
  homePins({
    diffs: vault.activeDiffs(),
    snippets: snippets.entries,
    tools: namedTools(toolsStore.rows, t),
    query: query.value,
    tags: props.tags,
    translate
  })
)
const hasPins = computed(() => pinned.value.rows.length + pinned.value.tools.length > 0)
const recent = computed(() =>
  homeRecent({
    diffs: vault.activeDiffs(),
    snippets: snippets.entries,
    now: vault.now,
    query: query.value,
    tags: props.tags,
    pinned: new Set(pinned.value.rows.map((tile) => `${tile.kind}-${tile.id}`)),
    translate
  })
)
const listed = computed(() => cappedDays(recent.value, MATCH_CAP))
const isEmpty = computed(() => !hasPins.value && recent.value.length === 0)
</script>

<template>
  <div class="home">
    <section v-if="hasPins" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.pinned') }}</h3>
      <div v-if="pinned.tools.length" class="home-grid">
        <div v-for="tile in pinned.tools" :key="tile.id" class="home-item home-pin">
          <button type="button" class="tile" :data-tip="tile.name" @click="openItem(tile)">
            <span class="glyph-well" :data-hue="tile.hue"><AppIcon :name="tile.icon" /></span>
            <span class="row-2-name">{{ tile.name }}</span>
          </button>
        </div>
      </div>
      <HomeRow v-for="tile in pinned.rows" :key="`${tile.kind}-${tile.id}`" :tile="tile" />
    </section>

    <section v-if="recent.length" class="home-block">
      <h3 class="home-head">{{ $t('homePanel.recent') }}</h3>
      <template v-for="day in listed.days" :key="day.key">
        <h4 class="home-day">{{ $t(day.labelKey) }}</h4>
        <HomeRow v-for="tile in day.tiles" :key="`${tile.kind}-${tile.id}`" :tile="tile" />
      </template>
      <p v-if="listed.more" class="home-day home-more">
        {{ $t('common.moreMatches', { n: listed.more }) }}
      </p>
    </section>

    <template v-if="isEmpty">
      <SidebarNoMatches v-if="query" @clear="shell.sidebarQuery = ''" />
      <template v-else>
        <p class="empty-note"><AppIcon name="inbox" /> {{ $t('homePanel.empty') }}</p>
        <div class="empty-cta">
          <button class="btn btn-primary btn-sm" :disabled="!tabs.canAdd" @click="newComparison">
            <AppIcon name="plus" /> {{ $t('savedDiffsSection.newComparisonCta') }}
          </button>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped src="./Styles/HomePanel.css"></style>
