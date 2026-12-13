<script setup lang="ts">
import { computed } from 'vue'
import { parseMarkdown } from '../../Domain/Markup/parseMarkdown'
import JiraRendered from './JiraRendered.vue'

const props = withDefaults(defineProps<{ content?: string; isTickable?: boolean }>(), {
  content: '',
  isTickable: false
})
const blocks = computed(() => parseMarkdown(props.content))
</script>

<template>
  <JiraRendered :blocks="blocks" :is-tickable="isTickable" />
</template>
