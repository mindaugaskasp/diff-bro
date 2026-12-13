<script setup lang="ts">
// Inline runs as real elements, recursing for nested emphasis. All text is
// interpolated: nothing here is parsed as HTML (hard rule 8).
import type { Inline } from '../../Domain/Markup/Inline'

defineProps<{ nodes: readonly Inline[] }>()
</script>

<template>
  <template v-for="(n, i) in nodes" :key="i"
    ><template v-if="n.type === 'text'">{{ n.text }}</template
    ><strong v-else-if="n.type === 'strong'"><JiraInline :nodes="n.inlines" /></strong
    ><em v-else-if="n.type === 'em'"><JiraInline :nodes="n.inlines" /></em
    ><u v-else-if="n.type === 'ins'"><JiraInline :nodes="n.inlines" /></u
    ><s v-else-if="n.type === 'del'"><JiraInline :nodes="n.inlines" /></s
    ><code v-else-if="n.type === 'code'" class="ji-mono">{{ n.text }}</code
    ><span v-else-if="n.type === 'link'" class="ji-link" :title="n.href">{{
      n.label
    }}</span></template
  >
</template>

<style scoped src="./Styles/JiraInline.css"></style>
