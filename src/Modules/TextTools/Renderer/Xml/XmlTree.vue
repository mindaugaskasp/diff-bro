<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { useFold } from '../ToolPanel/useFold'
import type { XmlNode } from '../../Domain/Xml/XmlNode'

const props = withDefaults(defineProps<{ node: XmlNode; depth?: number }>(), { depth: 0 })

const OPEN_DEPTH = 2
const STEP_PX = 14
const GUTTER_PX = 8

const hasChildren = computed(() => props.node.children.length > 0)
const { isOpen, rowAttrs, toggle, onKeydown } = useFold({
  isFoldable: () => hasChildren.value,
  isOpen: props.depth < OPEN_DEPTH
})
const pad = computed(() => ({ paddingLeft: `${String(props.depth * STEP_PX + GUTTER_PX)}px` }))
</script>

<template>
  <div class="xt">
    <div
      class="xt-row"
      :class="{ clickable: hasChildren }"
      :style="pad"
      v-bind="rowAttrs"
      @click="toggle"
      @keydown="onKeydown"
    >
      <span class="xt-tw">
        <AppIcon v-if="hasChildren" :name="isOpen ? 'chevron-down' : 'chevron-right'" />
      </span>
      <span class="xt-punct">&lt;</span><span class="xt-tag">{{ node.name }}</span
      ><span v-for="[k, v] in node.attrs" :key="k" class="xt-attr">
        <span class="xt-key">{{ k }}</span><span class="xt-punct">=</span
        ><span class="xt-val">"{{ v }}"</span></span
      ><span class="xt-punct">&gt;</span>
      <span v-if="hasChildren && !isOpen" class="xt-count">{{ node.children.length }}</span>
      <span v-else-if="node.text" class="xt-text">{{ node.text }}</span>
    </div>
    <template v-if="hasChildren && isOpen">
      <XmlTree v-for="(child, i) in node.children" :key="i" :node="child" :depth="depth + 1" />
    </template>
  </div>
</template>

<style scoped src="./Styles/XmlTree.css"></style>
