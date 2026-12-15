<script setup lang="ts">
// Cells interpolate through JiraInline, never v-html (hard rule 8).
import type { StyleValue } from 'vue'
import type { Block } from '../../Domain/Markup/Block'
import JiraInline from './JiraInline.vue'

const props = defineProps<{ block: Extract<Block, { type: 'table' }> }>()

// Markdown carries alignment per column; Jira has none, so every column starts.
const alignOf = (column: number): StyleValue | undefined => {
  const side = props.block.align[column]
  return side ? { textAlign: side } : undefined
}
</script>

<template>
  <div class="ji-table-wrap">
    <table class="ji-table">
      <thead v-if="block.head.length">
        <tr>
          <th v-for="(cell, i) in block.head" :key="i" :style="alignOf(i)">
            <JiraInline :nodes="cell" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, r) in block.rows" :key="r">
          <td v-for="(cell, i) in row" :key="i" :style="alignOf(i)">
            <JiraInline :nodes="cell" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./Styles/JiraTable.css"></style>
