<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { NamedTool } from '../../Domain/ToolRegistry/namedTools'
import { toolHue } from '../../Domain/ToolRegistry/toolHue'
import type { ToolRow } from '../../Domain/ToolRegistry/toolRows'
import { toolTileGroups } from '../../Domain/ToolRegistry/toolTileGroups'
import type { ToolsStore } from './createToolsStore'

const props = defineProps<{
  tools: readonly NamedTool<ToolRow>[]
  store: ToolsStore
  runCommand: (action: string) => void
}>()

const groups = computed(() => toolTileGroups(props.tools, props.store.pinned))
</script>

<template>
  <div class="tool-tiles">
    <p v-if="!groups.length" class="tt-empty">{{ $t('tools.section.noToolsMatchTryRemoving') }}</p>
    <section v-for="group in groups" :key="group.key" class="tt-group">
      <h3 class="tt-head">
        <AppIcon v-if="group.key === 'pinned'" name="star-filled" class="tt-star" />
        <span v-else class="tt-dot glyph-well" :data-hue="group.key" aria-hidden="true"></span>
        {{ $t(group.labelKey) }}
      </h3>
      <div class="tt-grid">
        <div v-for="tool in group.tools" :key="tool.id" class="tt-cell">
          <button
            type="button"
            class="tile tt-tile"
            :data-tip="tool.descKey ? $t(tool.descKey) : tool.name"
            @click="runCommand(tool.action)"
          >
            <span class="glyph-well" :data-hue="toolHue(tool.id)"
              ><AppIcon :name="tool.icon"
            /></span>
            <span class="row-2-name tt-name">{{ tool.name }}</span>
          </button>
          <button
            type="button"
            class="tt-pin"
            :class="{ on: tool.isPinned }"
            :aria-pressed="tool.isPinned"
            :aria-label="
              tool.isPinned
                ? $t('toolRow.unpin', { name: tool.name })
                : $t('toolRow.pin', { name: tool.name })
            "
            @click="store.togglePin(tool.id)"
          >
            <AppIcon :name="tool.isPinned ? 'star-filled' : 'star'" />
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped src="./Styles/ToolTiles.css"></style>
