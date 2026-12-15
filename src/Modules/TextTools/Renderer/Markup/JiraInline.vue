<script setup lang="ts">
// Inline runs as real elements, recursing for nested emphasis. All text is
// interpolated: nothing here is parsed as HTML (hard rule 8).
import type { Emphasis, Inline } from '../../Domain/Markup/Inline'

defineProps<{ nodes: readonly Inline[] }>()

const EMPHASIS_TAGS: Readonly<Record<Emphasis, string>> = {
  strong: 'strong',
  em: 'em',
  ins: 'u',
  del: 's'
}
</script>

<template>
  <template v-for="(n, i) in nodes" :key="i"
    ><code v-if="n.type === 'code'" class="ji-mono">{{ n.text }}</code
    ><template v-else-if="'text' in n">{{ n.text }}</template
    ><span v-else-if="'href' in n" class="ji-link" :title="n.href">{{ n.label }}</span
    ><component :is="EMPHASIS_TAGS[n.type]" v-else><JiraInline :nodes="n.inlines" /></component
  ></template>
</template>

<style scoped src="./Styles/JiraInline.css"></style>
