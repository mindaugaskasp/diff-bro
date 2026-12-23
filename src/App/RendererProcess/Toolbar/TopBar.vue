<script setup lang="ts">
// The one row above the comparison (#144): the tabs, then the actions.
import { TAB_DRAG_TYPE } from '../../../Modules/Snippets/renderer'
import { OpenTabName, TabBar, startTabDrag } from '../../../Modules/Tabs/renderer'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import AppToolbar from './AppToolbar.vue'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTabsStore } from '../Tabs/useTabsStore'

const tabs = useTabsStore()
const settings = useSettingsStore()
</script>

<template>
  <div class="topbar band">
    <TabBar
      v-if="settings.tabPlacement === 'top'"
      :store="tabs"
      :mod="MOD"
      @drag="(dragged, tabId) => startTabDrag(dragged, tabId, TAB_DRAG_TYPE)"
    />
    <OpenTabName v-else :store="tabs" />
    <AppToolbar />
  </div>
</template>

<style scoped src="./Styles/TopBar.css"></style>
