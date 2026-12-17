<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { RowMeta } from '../../../Modules/Snippets/renderer'
import { presentOf } from '../../../Shared/Kernel/presentOf'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { rowMenuAnchor } from '../../../Shared/Ui/Menu/rowMenuAnchor'
import { ageOf } from '../../../Shared/Ui/Row/ageOf'
import HomeDeleteButton from './HomeDeleteButton.vue'
import type { HomeEntryTile } from './HomeTile'
import { useHomeActions } from './useHomeActions'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { useUiStore } from '../Window/useUiStore'

const props = defineProps<{ tile: HomeEntryTile }>()

const snippets = useSnippetStore()
const settings = useSettingsStore()
const { openItem } = useHomeActions()
const shell = useUiStore()
const row = useTemplateRef<HTMLElement>('row')

function openMenu(pressed: MouseEvent): void {
  const anchor = rowMenuAnchor(pressed, presentOf(row.value, 'the home row'))
  const kind = props.tile.kind === 'snippet' ? 'snippet' : 'diff'
  shell.rowMenu = { kind, id: props.tile.id, ...anchor }
}
</script>

<template>
  <div ref="row" class="home-item" @contextmenu.prevent="openMenu($event)">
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
