<script setup lang="ts">
// The one row above the comparison (#144): the tabs, then the actions.
import { TAB_DRAG_TYPE } from '../../../Modules/Snippets/renderer'
import { TabBar, startTabDrag } from '../../../Modules/Tabs/renderer'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import AppToolbar from './AppToolbar.vue'
import { useTabsStore } from '../Tabs/useTabsStore'

const tabs = useTabsStore()
</script>

<template>
  <div class="topbar band">
    <TabBar
      :store="tabs"
      :mod="MOD"
      @drag="(dragged, tabId) => startTabDrag(dragged, tabId, TAB_DRAG_TYPE)"
    />
    <AppToolbar />
  </div>
</template>

<style scoped src="./Styles/TopBar.css"></style>
