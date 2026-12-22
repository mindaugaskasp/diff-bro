<script setup lang="ts">
import { ref, watch } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { useCopyFeedback } from '../../../../Shared/Ui/Control/useCopyFeedback'
import type { ImageExportStore, Picture } from '../ImageExportStore'

// Opens before its picture exists and fills in where it stands. Main took
// the picture and still holds it; this shows the preview it was handed.
const props = defineProps<{ store: ImageExportStore; picture: Picture | null }>()
const { copied, flash } = useCopyFeedback()
const isBusy = ref(false)
const primary = ref<HTMLButtonElement | null>(null)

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

// The primary was off when the shell placed focus, so focus waits on the panel.
watch(
  () => props.picture,
  () => {
    const button = presentOf(primary.value, 'the primary action')
    if (document.activeElement === button.closest('.dialog')) button.focus()
  },
  { flush: 'post' }
)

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
    size="large"
    class="shot-dialog"
    :class="{ 'out-of-shot': store.isCapturing }"
    :title="$t('imageExport.diffImageDialog.exportAsImage')"
    @close="store.close()"
  >
    <div class="shot-frame">
      <div class="shot" :aria-busy="picture === null">
        <img
          v-if="picture"
          :src="picture.previewUrl"
          :alt="$t(ALT_KEYS[picture.subject], { name: picture.name })"
        />
      </div>
      <p v-if="picture && picture.hiddenColumns > 0" class="dialog-note warn">
        {{ $t('imageExport.diffImageDialog.hiddenColumns', picture.hiddenColumns) }}
      </p>
      <p v-if="picture?.isTruncated === true" class="dialog-note warn">
        <i18n-t :keypath="TRUNCATED_KEYS[picture.subject]" tag="span">
          <template #setting>
            <strong>{{ $t('imageExport.diffImageDialog.maxDiffImageHeight') }}</strong>
          </template>
        </i18n-t>
      </p>
      <p v-if="picture" class="dialog-note shot-status" role="status">
        {{ $t(SHOT_KEYS[picture.subject], { w: picture.width, h: picture.height }) }}
      </p>
      <p v-else class="dialog-note shot-status" role="status">
        {{ $t('imageExport.diffImageDialog.takingThePicture') }}
      </p>
    </div>

    <template #actions>
      <button type="button" class="btn btn-ghost" @click="store.close()">
        {{ $t('common.close') }}
      </button>
      <button type="button" class="btn" :disabled="isBusy || !picture" @click="save">
        {{ $t('imageExport.diffImageDialog.savePNG') }}
      </button>
      <button
        ref="primary"
        type="button"
        class="btn btn-primary"
        :disabled="isBusy || !picture"
        @click="copy"
      >
        <AppIcon :name="copied ? 'check' : 'copy'" />
        {{ copied ? $t('common.copied') : $t('diffImageDialog.copyImage') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="../Styles/DiffImageDialog.css"></style>
