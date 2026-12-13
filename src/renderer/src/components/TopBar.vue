<script setup>
// The one row above the comparison (#144): the tabs, then the actions.
import AppToolbar from './AppToolbar.vue'
import { TabBar, startTabDrag } from '../../../Modules/Tabs/renderer'
import { TAB_DRAG_TYPE } from '../../../Modules/Snippets/renderer'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { MOD } from '../../../Shared/Ui/mod'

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

<style scoped src="./styles/TopBar.css"></style>
