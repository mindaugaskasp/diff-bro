<script setup lang="ts">
import { AppUpdatedNotice, appUpdateNews } from '../../../Modules/Tabs/renderer'
import { useTabsStore } from '../Tabs/useTabsStore'

// Main says when a newer build replaced the one running; the notice
// restarts into it through main.
const tabs = useTabsStore()
appUpdateNews.listen((listener) => {
  window.api.onAppUpdated(listener)
})
const relaunch = async (): Promise<unknown> => window.api.relaunch()
</script>

<template>
  <AppUpdatedNotice :store="tabs" :relaunch="relaunch" />
</template>
