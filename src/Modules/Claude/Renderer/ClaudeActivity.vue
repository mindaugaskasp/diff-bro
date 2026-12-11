<script setup lang="ts">
import { onMounted } from 'vue'
import type { ClaudeStore } from './ClaudeStore'

const props = defineProps<{ store: ClaudeStore; age: (when: number) => string }>()

onMounted(() => props.store.loadActivity())
</script>

<template>
  <div class="activity-head">
    <h4>{{ $t('claude.activity.title') }}</h4>
    <button
      v-if="store.activity.length"
      type="button"
      class="btn btn-sm"
      @click="store.clearActivity()"
    >
      {{ $t('claude.activity.clear') }}
    </button>
  </div>
  <p v-if="!store.activity.length" class="activity-empty">{{ $t('claude.activity.empty') }}</p>
  <ol v-else class="activity-list">
    <li v-for="(entry, index) in store.activity" :key="`${entry.when}-${index}`">
      <code>{{ entry.tool }}</code>
      <span class="activity-item">{{ entry.touched ?? '' }}</span>
      <span class="activity-age">{{ age(entry.when) }}</span>
    </li>
  </ol>
</template>

<style scoped src="./Styles/SettingsHeading.css"></style>
<style scoped src="./Styles/ClaudeActivity.css"></style>
