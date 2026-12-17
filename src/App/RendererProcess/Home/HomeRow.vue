<script setup lang="ts">
import { RowMeta } from '../../../Modules/Snippets/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import HomeDeleteButton from './HomeDeleteButton.vue'
import type { HomeEntryTile } from './HomeTile'
import { useHomeActions } from './useHomeActions'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'

defineProps<{ tile: HomeEntryTile }>()

const snippets = useSnippetStore()
const settings = useSettingsStore()
const { openItem } = useHomeActions()
</script>

<template>
  <div class="home-item">
    <button type="button" class="row-2 home-row" @click="openItem(tile)">
      <span class="glyph-well" :data-hue="tile.hue"><AppIcon :name="tile.icon" /></span>
      <span class="row-2-text">
        <span class="home-line">
          <span class="row-2-name">{{ tile.name }}</span>
          <span class="home-age">{{ ageOf(tile.at) }}</span>
        </span>
        <RowMeta
          :store="snippets"
          :lead-key="tile.kindKey"
          :kind-key="tile.formatKey"
          :tags="settings.showRowTags ? tile.tags : []"
        />
      </span>
    </button>
    <HomeDeleteButton :tile="tile" />
  </div>
</template>

<style scoped src="./Styles/HomeRow.css"></style>
