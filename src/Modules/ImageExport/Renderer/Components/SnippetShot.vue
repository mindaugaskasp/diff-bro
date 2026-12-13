<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ImageExportStore, SnippetStage } from '../ImageExportStore'
import type { Tokenizer } from '../Tokenizer'
import { useCaptureRegion } from '../useCaptureRegion'
import SnippetCode from './SnippetCode.vue'

// The stage a snippet is photographed on: it covers the comparison's
// column for one shot, so the picture is the app's own drawing. A diagram
// is another module's to draw and comes in the slot.
const props = defineProps<{ store: ImageExportStore; stage: SnippetStage; tokenizer: Tokenizer }>()

const body = ref<HTMLElement | null>(null)
useCaptureRegion(body)

const isDiagram = computed(() => props.stage.language === 'mermaid')
// What the slot's drawing is given: the source, and what to say when it
// is drawn or cannot be.
const diagram = computed(() => ({
  code: props.stage.code,
  onRendered: (): void => {
    props.store.markStagePainted()
  },
  onError: (): void => {
    props.store.markStageFailed()
  }
}))
</script>

<template>
  <div class="snippet-shot" data-capture-stage>
    <div class="shot-head band band-row">
      <span class="shot-name">{{ stage.name }}</span>
      <span v-if="stage.language !== ''" class="shot-lang">{{ stage.language }}</span>
    </div>
    <div ref="body" class="shot-body">
      <div v-if="isDiagram" class="shot-figure">
        <slot name="diagram" v-bind="diagram" />
      </div>
      <SnippetCode
        v-else
        :code="stage.code"
        :language="stage.language"
        :tokenizer="tokenizer"
        @settled="store.markStagePainted()"
      />
    </div>
  </div>
</template>

<style scoped src="../Styles/SnippetShot.css"></style>
