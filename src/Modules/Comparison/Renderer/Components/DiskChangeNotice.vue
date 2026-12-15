<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

// A file moved under the comparison. Its own label and not the passing
// notice: it holds long enough to read, and is dismissed by hand.
defineProps<{ store: ComparisonStore }>()
</script>

<template>
  <transition name="fade">
    <div v-if="store.diskNotice !== null" class="disk-notice" role="status">
      <AppIcon name="clock" class="dn-icon" />
      <span class="dn-text">{{ store.diskNotice }}</span>
      <button
        class="dn-x"
        :data-tip="$t('diskChangeNotice.dismiss')"
        :aria-label="$t('diskChangeNotice.dismissTheFileChangedNotice')"
        @click="store.dismissDiskNotice()"
      >
        <AppIcon name="x" />
      </button>
    </div>
  </transition>
</template>

<style scoped src="../Styles/DiskChangeNotice.css"></style>
