<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { adjacentTabId } from '../../Domain/Strip/adjacentTabId'
import { hasContent } from '../../Domain/Tab/hasContent'
import { MAX_TAB_NAME } from '../../Domain/Name/maxTabName'
import { shortTabLabel } from '../../Domain/Name/shortTabLabel'
import { stripTabs } from '../../Domain/Strip/stripTabs'
import { tabLabel } from '../../Domain/Name/tabLabel'
import { tabTitle } from '../../Domain/Name/tabTitle'
import type { TabsStore } from '../Store/TabsStore'
import { tabsFullText } from '../Capacity/tabsFullText'
import { useTabContextMenu } from '../Menu/useTabContextMenu'
import { useTabOverflow } from '../Strip/useTabOverflow'
import { useTabRename } from '../Name/useTabRename'
import TabContextMenu from './TabContextMenu.vue'

// The strip of open tabs. A tab is a row of two buttons and never a
// button in a button: nested, the close control is out of reach of the
// keyboard.
const props = defineProps<{ store: TabsStore; mod: string }>()
const emit = defineEmits<{ drag: [dragged: DragEvent, tabId: string] }>()

const strip = computed(() =>
  stripTabs(props.store.tabs, {
    activeId: props.store.activeId,
    hasContent: hasContent(props.store.liveDocument.snapshot)
  })
)
// The name follows the comparison on screen: a tab stops being Untitled
// the moment a file lands in it.
watch(
  () => tabTitle(props.store.liveDocument.snapshot),
  () => {
    props.store.syncActiveTitle()
  }
)

const rename = useTabRename(props.store, useTemplateRef<HTMLInputElement[]>('nameInput'))
const { renamingId, draft } = rename

const track = ref<HTMLElement | null>(null)
// A tab begun on the start surface keeps its id and shows only later.
const overflow = useTabOverflow(
  track,
  () => `${String(props.store.activeId)}|${String(strip.value.length)}`
)
const { isOverflowing } = overflow
const neighbour = (delta: number): string | null =>
  adjacentTabId(props.store.tabs, props.store.activeId, delta)
// The arrows carry the tab in front with them and do not pan away from it.
function stepTo(delta: number): void {
  const id = neighbour(delta)
  if (id !== null) props.store.activate(id)
}
watch(
  () => props.store.tabs.length,
  () => void nextTick(overflow.measure)
)

const menu = useTabContextMenu(() => props.store.tabs)
const { isOpen: isMenuOpen, place: menuPlace, items: menuItems, cursor: menuCursor } = menu
const run = (id: string, action: string): void => {
  props.store.requestMenuAction(id, action)
}
function pick(action: string): void {
  const id = menu.anchorId.value
  menu.close()
  if (id !== null) run(id, action)
}
// Shift+F10 is the platform's "open the menu here": the strip is in
// reach without a pointer.
function onTabKey(pressed: KeyboardEvent, tabId: string): void {
  const isMenuKey = (pressed.key === 'F10' && pressed.shiftKey) || pressed.key === 'ContextMenu'
  if (!isMenuKey || !(pressed.currentTarget instanceof Element)) return
  pressed.preventDefault()
  const box = pressed.currentTarget.getBoundingClientRect()
  menu.show(tabId, { x: box.left + 8, y: box.bottom }, true)
}
</script>

<template>
  <div v-if="store.isVisible" class="diff-tabs band">
    <button
      v-if="isOverflowing"
      class="scroll scroll-left"
      :disabled="neighbour(-1) === null"
      :data-tip="$t('diffTabBar.previousComparison')"
      :aria-label="$t('diffTabBar.previousComparison')"
      @click="stepTo(-1)"
    >
      <AppIcon name="chevron-left" />
    </button>

    <div
      ref="track"
      class="track"
      role="tablist"
      :aria-label="$t('diffTabBar.openComparisons')"
      @scroll="overflow.measure()"
    >
      <div
        v-for="tab in strip"
        :key="tab.id"
        class="tab"
        :class="{ active: tab.id === store.activeId }"
        :data-active="tab.id === store.activeId"
        :draggable="tab.kind === 'snippet'"
        @dragstart="emit('drag', $event, tab.id)"
        @contextmenu.prevent="menu.show(tab.id, { x: $event.clientX, y: $event.clientY })"
      >
        <span class="tab-label">
          <button
            class="tab-open"
            :class="{ renaming: renamingId === tab.id }"
            role="tab"
            :aria-selected="tab.id === store.activeId"
            :data-tip="$t('diffTabBar.tabTip', { name: tabLabel(tab) })"
            @click="store.activate(tab.id)"
            @dblclick="tab.kind === 'snippet' || rename.start(tab)"
            @auxclick.middle.prevent="store.requestClose(tab.id)"
            @keydown="onTabKey($event, tab.id)"
          >
            <AppIcon v-if="tab.kind === 'snippet'" name="code" class="kind" />
            <span class="name">{{ shortTabLabel(tab) }}</span>
          </button>
          <input
            v-if="renamingId === tab.id"
            ref="nameInput"
            v-model="draft"
            class="tab-rename"
            type="text"
            spellcheck="false"
            :maxlength="MAX_TAB_NAME"
            :aria-label="$t('diffTabBar.renameTab', { name: tabLabel(tab) })"
            @keyup.enter="rename.commit()"
            @keyup.escape="renamingId = null"
            @blur="rename.commit()"
          />
        </span>
        <button
          class="tab-close row-btn"
          :class="{ unsaved: store.isUnsaved(tab) }"
          :aria-label="$t('diffTabBar.closeTab', { name: tabLabel(tab) })"
          @click="store.requestClose(tab.id)"
        >
          <span v-if="store.isUnsaved(tab)" class="dirty" aria-hidden="true"></span>
          <AppIcon name="x" />
        </button>
      </div>
    </div>

    <button
      v-if="isOverflowing"
      class="scroll scroll-right"
      :disabled="neighbour(1) === null"
      :data-tip="$t('diffTabBar.nextComparison')"
      :aria-label="$t('diffTabBar.nextComparison')"
      @click="stepTo(1)"
    >
      <AppIcon name="chevron-right" />
    </button>

    <button
      class="add"
      :disabled="!store.canAdd"
      :data-tip="store.canAdd ? $t('diffTabBar.startTip', { mod }) : tabsFullText(store.tabs)"
      :aria-label="$t('diffTabBar.newComparison')"
      @click="store.newUntitledTab()"
    >
      <AppIcon name="plus" />
    </button>

    <TabContextMenu
      v-if="isMenuOpen"
      :place="menuPlace"
      :items="menuItems"
      :cursor="menuCursor"
      @pick="pick"
      @hover="menuCursor = $event"
      @key="menu.keyHandler(run)($event)"
      @close="menu.close()"
    />
  </div>
</template>

<style scoped src="../Styles/DiffTabBar.css"></style>
