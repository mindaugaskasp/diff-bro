<script setup>
// The photo studio: a snippet claims the diff column for one shot
// (the store's snippetStage), so the picture is the app's own rendering.
import { computed, ref } from 'vue'
import { useImageExportStore } from '../../../../../App/Renderer/useImageExportStore'
import { useCaptureRegion } from '../../../../../Modules/ImageExport/renderer'
import { shaped } from '../../../utils/props'
import { MermaidDiagram } from '../../../../../Modules/Comparison/renderer'
import { diagramDesk } from '../../../../../App/Renderer/diagramDesk'
import SnippetCode from '../../../components/SnippetCode.vue'

const props = defineProps({
  /** @type {import('vue').PropType<import('../../../types').SnippetShot>} */
  shot: { type: Object, required: true, validator: shaped('name', 'language', 'code') }
})

const imageExport = useImageExportStore()
const body = ref(null)
useCaptureRegion(body)

const isDiagram = computed(() => props.shot.language === 'mermaid')
</script>

<template>
  <div class="snippet-shot" data-capture-stage>
    <div class="shot-head band band-row">
      <span class="shot-name">{{ shot.name }}</span>
      <span v-if="shot.language" class="shot-lang">{{ shot.language }}</span>
    </div>
    <div ref="body" class="shot-body">
      <div v-if="isDiagram" class="shot-figure">
        <MermaidDiagram
          :desk="diagramDesk"
          :code="shot.code"
          :debounce="0"
          @rendered="imageExport.markStagePainted()"
          @error="imageExport.markStageFailed()"
        />
      </div>
      <SnippetCode
        v-else
        :code="shot.code"
        :language="shot.language"
        @settled="imageExport.markStagePainted()"
      />
    </div>
  </div>
</template>

<style scoped src="./styles/SnippetShot.css"></style>
