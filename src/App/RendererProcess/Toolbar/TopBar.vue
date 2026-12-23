<script setup lang="ts">
// The one row above the comparison (#144): the tabs, then the actions.
import { TAB_DRAG_TYPE } from '../../../Modules/Snippets/renderer'
import { OpenTabName, TabBar, startTabDrag } from '../../../Modules/Tabs/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import AppToolbar from './AppToolbar.vue'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTabsStore } from '../Tabs/useTabsStore'

const tabs = useTabsStore()
const settings = useSettingsStore()
</script>

<template>
  <div class="topbar band">
    <button
      type="button"
      class="btn btn-icon btn-sm sidebar-toggle"
      :aria-label="settings.sidebarCollapsed ? $t('sidebarNav.show') : $t('sidebarNav.hide')"
      :data-tip="
        settings.sidebarCollapsed
          ? $t('sidebarNav.showTip', { mod: MOD })
          : $t('sidebarNav.hideTip', { mod: MOD })
      "
      @click="settings.setSidebarCollapsed(!settings.sidebarCollapsed)"
    >
      <AppIcon :name="settings.sidebarCollapsed ? 'sidebar-hidden' : 'sidebar-shown'" />
    </button>
    <span class="topbar-rule" aria-hidden="true"></span>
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
