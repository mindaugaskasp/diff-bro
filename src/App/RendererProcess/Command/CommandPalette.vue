<script setup lang="ts">
// A ⌘K-style palette over every menu command, drawn from the same buildMenus()
// as the menu bar. What it lists is paletteRows; the keys are useRowKeys.
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useBackdropClose } from '../../../Shared/Ui/Dialog/useBackdropClose'
import { useModalLayer } from '../../../Shared/Ui/Dialog/useModalLayer'
import { useRowKeys } from '../../../Shared/Ui/Keyboard/useRowKeys'
import { comboboxLinks } from '../../../Shared/Ui/Search/comboboxLinks'
import { optionId } from '../../../Shared/Ui/Search/optionId'
import { buildMenus } from '../AppMenu/buildMenus'
import { useMenuLook } from '../AppMenu/useMenuLook'
import { flattenCommands } from './flattenCommands'
import { paletteRows } from './paletteRows'
import { useCommands } from './useCommands'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useUiStore } from '../Window/useUiStore'

const shell = useUiStore()
const settings = useSettingsStore()
const { runFromMenu } = useCommands()
const commands = flattenCommands(buildMenus(runFromMenu, useMenuLook().value))
const query = ref('')
const selected = ref(0)
const input = useTemplateRef<HTMLInputElement>('input')
const rowList = useTemplateRef<HTMLElement>('rowList')
const panel = useTemplateRef<HTMLElement>('panel')

const ROWS_ID = 'cp-list'
const isTools = computed(() => shell.paletteScope === 'tools')
const isFiltered = computed(() => query.value.trim() !== '')
const searchLabel = computed(() =>
  t(isTools.value ? 'palette.searchTools' : 'palette.searchCommands')
)
const rows = computed(() =>
  paletteRows(query.value, {
    isTools: isTools.value,
    commands,
    recentTools: settings.recentTools,
    translate: t,
    dispatch: runFromMenu
  })
)
const links = computed(() => comboboxLinks(ROWS_ID, rows.value.length > 0 ? selected.value : null))
watch(rows, () => {
  selected.value = 0
})
watch(selected, (place) => {
  rowList.value?.children.item(place)?.scrollIntoView({ block: 'nearest' })
})

function close(): void {
  shell.showCommandPalette = false
}
function choose(place: number): void {
  const row = rows.value[place]
  if (!row) return
  close()
  row.choose()
}

const { onKeydown } = useRowKeys({
  count: () => rows.value.length,
  selected,
  onChoose: choose,
  onDismiss: close
})
const { onPointerDown, onClick } = useBackdropClose(close)
useModalLayer({
  panel,
  onEscape: (pressed) => {
    pressed.stopPropagation()
    close()
  }
})

onMounted(() => {
  input.value?.focus()
})
</script>

<template>
  <div class="cp-backdrop" @pointerdown="onPointerDown" @click="onClick">
    <div
      ref="panel"
      class="cp"
      role="dialog"
      aria-modal="true"
      :aria-label="$t('commandPalette.commandPalette')"
    >
      <div class="cp-search">
        <AppIcon name="search" class="cp-ico" />
        <input
          ref="input"
          v-model="query"
          class="cp-input field-bare"
          type="text"
          :placeholder="searchLabel"
          :aria-label="searchLabel"
          autocomplete="off"
          spellcheck="false"
          v-bind="links"
          @keydown="onKeydown"
        />
        <span class="cp-kbd">{{ $t('commandPalette.esc') }}</span>
      </div>
      <ul :id="ROWS_ID" ref="rowList" class="cp-list" role="listbox" @mousedown.prevent>
        <li v-if="!rows.length" class="cp-empty" role="presentation">
          {{ isTools ? $t('palette.noTool') : $t('palette.noCommand') }}
        </li>
        <li
          v-for="(row, place) in rows"
          :id="optionId(ROWS_ID, place)"
          :key="row.key"
          class="cp-row"
          role="option"
          :aria-selected="place === selected"
          :class="{ sel: place === selected, tool: isTools }"
          :data-section="row.section || undefined"
          @mouseenter="selected = place"
          @click="choose(place)"
        >
          <AppIcon v-if="isTools" :name="row.icon" class="cp-tool-ico" />
          <span class="cp-name">{{ row.name }}</span>
          <span v-if="isTools" class="cp-kind">{{ row.kind }}</span>
          <span v-else-if="isFiltered" class="cp-kind">{{ row.group }}</span>
          <span v-if="row.keys" class="cp-keys">{{ row.keys }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped src="./Styles/CommandPalette.css"></style>
