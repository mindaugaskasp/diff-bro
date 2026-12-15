<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { TabsStore } from '../Store/TabsStore'
import { useAppUpdated } from '../Update/useAppUpdated'

const props = defineProps<{ store: TabsStore; relaunch: () => Promise<unknown> }>()
const { version, isBlocked, restart, dismiss } = useAppUpdated(props.store, props.relaunch)
</script>

<template>
  <transition name="fade">
    <div v-if="version" class="update-notice" role="status">
      <AppIcon name="refresh" class="un-icon" />
      <span class="un-text">
        {{
          isBlocked
            ? $t('appUpdatedNotice.saveSnippetFirst')
            : $t('appUpdatedNotice.updated', { version })
        }}
      </span>
      <button class="btn btn-sm" @click="restart">{{ $t('appUpdatedNotice.restart') }}</button>
      <button
        class="un-x"
        :data-tip="$t('appUpdatedNotice.dismiss')"
        :aria-label="$t('appUpdatedNotice.dismiss')"
        @click="dismiss"
      >
        <AppIcon name="x" />
      </button>
    </div>
  </transition>
</template>

<style scoped src="../Styles/AppUpdatedNotice.css"></style>
