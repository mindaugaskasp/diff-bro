<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { EdgeRow } from '../../Domain/Diagram/EdgeRow'
import type { NodeRow } from '../../Domain/Diagram/NodeRow'

// What changed between two diagrams, as a list beside the drawing.
const props = defineProps<{ nodes: readonly NodeRow[]; edges: readonly EdgeRow[] }>()

const MARKS = { added: '+', removed: '−', changed: '±', renamed: '±', same: '' } as const
const CLASSES = { added: 'add', removed: 'del', changed: 'chg', renamed: 'chg', same: '' } as const

const nameOf = (node: NodeRow): string => (node.label === '' ? node.id : node.label)
// Labels by id, so an edge reads "orders → ledger" and not the ids the
// source happens to use.
const labels = computed(() => new Map(props.nodes.map((node) => [node.id, nameOf(node)])))
const labelOf = (id: string): string => labels.value.get(id) ?? id

// Only what the mark does not say already: "+ authz" means new.
function formerOf(node: NodeRow): string {
  if (node.status === 'renamed') return t('diagramChangeRegister.wasId', { id: node.wasId ?? '' })
  const isRelabelled = node.status === 'changed' && node.was !== undefined
  return isRelabelled ? t('diagramChangeRegister.wasLabel', { label: node.was }) : ''
}
</script>

<template>
  <aside class="dg-register">
    <template v-if="nodes.length > 0">
      <h3 class="reghead">
        {{ $t('diagramChangeRegister.nodes') }}<span class="count">{{ nodes.length }}</span>
      </h3>
      <ul class="reglist">
        <li v-for="node in nodes" :key="`n${node.id}`" class="regrow" :class="CLASSES[node.status]">
          <span class="rmark" aria-hidden="true">{{ MARKS[node.status] }}</span>
          <span class="rname">{{ nameOf(node) }}</span>
          <span v-if="formerOf(node) !== ''" class="rwas">{{ formerOf(node) }}</span>
        </li>
      </ul>
    </template>
    <template v-if="edges.length > 0">
      <h3 class="reghead">
        {{ $t('diagramChangeRegister.edges') }}<span class="count">{{ edges.length }}</span>
      </h3>
      <ul class="reglist">
        <li
          v-for="edge in edges"
          :key="`e${edge.start}${edge.end}${edge.status}`"
          class="regrow"
          :class="CLASSES[edge.status]"
        >
          <span class="rmark" aria-hidden="true">{{ MARKS[edge.status] }}</span>
          <span class="rname"
            >{{ labelOf(edge.start) }} <span class="arrow">→</span> {{ labelOf(edge.end) }}</span
          >
        </li>
      </ul>
    </template>
  </aside>
</template>

<style scoped src="../Styles/DiagramChangeRegister.css"></style>
