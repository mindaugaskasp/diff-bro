<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { useCopyFeedback } from '../../../../Shared/Ui/Control/useCopyFeedback'
import type { ImageExportStore, Picture } from '../ImageExportStore'

// The preview of a picture, and the two things done with one: it is
// copied, or saved as a PNG. Main took it and still holds it; this shows
// the preview it was handed.
const props = defineProps<{ store: ImageExportStore; picture: Picture }>()
const { copied, flash } = useCopyFeedback()
const isBusy = ref(false)

// One preview for a comparison, a snippet and a diagram; the words move.
const ALT_KEYS = {
  diff: 'diffImageDialog.diffViewOf',
  snippet: 'imageExport.diffImageDialog.altSnippet',
  diagram: 'imageExport.diffImageDialog.altDiagram'
} as const
const SHOT_KEYS = {
  diff: 'imageExport.diffImageDialog.shotOfDiff',
  snippet: 'imageExport.diffImageDialog.shotOfSnippet',
  diagram: 'imageExport.diffImageDialog.shotOfDiagram'
} as const
const TRUNCATED_KEYS = {
  diff: 'imageExport.diffImageDialog.truncatedDiff',
  snippet: 'imageExport.diffImageDialog.truncatedSnippet',
  diagram: 'imageExport.diffImageDialog.truncatedDiagram'
} as const

const alt = computed(() => t(ALT_KEYS[props.picture.subject], { name: props.picture.name }))
const shotKey = computed(() => SHOT_KEYS[props.picture.subject])
const truncatedKey = computed(() => TRUNCATED_KEYS[props.picture.subject])

async function copy(): Promise<void> {
  isBusy.value = true
  await props.store.copy()
  if (props.store.isCopied) flash()
  isBusy.value = false
}

async function save(): Promise<void> {
  isBusy.value = true
  await props.store.save()
  isBusy.value = false
}
</script>

<template>
  <DialogShell
    width="720px"
    :title="$t('imageExport.diffImageDialog.exportAsImage')"
    @close="store.close()"
  >
    <div class="shot">
      <img :src="picture.previewUrl" :alt="alt" />
    </div>
    <p class="dialog-note">
      {{ $t(shotKey, { w: picture.width, h: picture.height }) }}
    </p>
    <p v-if="picture.hiddenColumns > 0" class="dialog-note warn">
      {{ $t('imageExport.diffImageDialog.hiddenColumns', picture.hiddenColumns) }}
    </p>
    <p v-if="picture.isTruncated === true" class="dialog-note warn">
      <i18n-t :keypath="truncatedKey" tag="span">
        <template #setting>
          <strong>{{ $t('imageExport.diffImageDialog.maxDiffImageHeight') }}</strong>
        </template>
      </i18n-t>
    </p>

    <template #actions>
      <div class="export-actions">
        <button type="button" class="btn btn-ghost" @click="store.close()">
          {{ $t('common.close') }}
        </button>
        <button type="button" class="btn" :disabled="isBusy" @click="save">
          {{ $t('imageExport.diffImageDialog.savePNG') }}
        </button>
        <button type="button" class="btn btn-primary" :disabled="isBusy" @click="copy">
          <AppIcon :name="copied ? 'check' : 'copy'" />
          {{ copied ? $t('common.copied') : $t('diffImageDialog.copyImage') }}
        </button>
      </div>
    </template>
  </DialogShell>
</template>

<style scoped src="../Styles/DiffImageDialog.css"></style>
