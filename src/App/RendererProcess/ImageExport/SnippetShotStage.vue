<script setup lang="ts">
import { MermaidDiagram } from '../../../Modules/Comparison/renderer'
import { SnippetShot } from '../../../Modules/ImageExport/renderer'
import { diagramDesk } from '../Comparison/diagramDesk'
import { codeTokenizer } from './codeTokenizer'
import { useImageExportStore } from './useImageExportStore'

type Stage = NonNullable<ReturnType<typeof useImageExportStore>['snippetStage']>

// A snippet staged for its picture, coloured by the editor's tokenizer.
defineProps<{ stage: Stage }>()
const imageExport = useImageExportStore()
</script>

<template>
  <SnippetShot :store="imageExport" :stage="stage" :tokenizer="codeTokenizer">
    <template #diagram="drawing">
      <MermaidDiagram :desk="diagramDesk" :debounce="0" v-bind="drawing" />
    </template>
  </SnippetShot>
</template>
