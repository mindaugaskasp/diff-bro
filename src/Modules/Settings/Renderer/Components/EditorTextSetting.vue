<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { fontStack } from '../../Domain/Font/fontStack'
import { installedFonts } from '../../Domain/Font/installedFonts'
import type { EditorFontStore } from '../createEditorFontStore'

// The face and the size of the editor's text, with a sample of both.
const props = defineProps<{
  fonts: EditorFontStore
  // The zoom of the comparison: its level, and that level in words.
  zoom: number
  zoomLabel: string
  mod: string
}>()
const emit = defineEmits<{ zoom: [delta: number] }>()

const installed = ref<string[]>([])
// Code and no copy: the characters that look alike are what a sample is for.
const PREVIEW = [
  'const diff = compare(left, right) // 0O 1lI {}[]',
  'curl -fsS https://example.com/health'
]

// A canvas measures one sample in each face; a missing face measures as
// its fallback.
function measure(): (css: string) => number {
  const canvas = document.createElement('canvas').getContext('2d')
  return (css) => {
    if (!canvas) return 0
    canvas.font = css
    return canvas.measureText('mmmmmmmmmmlli 0O1{}').width
  }
}
onMounted(() => {
  installed.value = installedFonts(measure())
})
const previewFace = computed(() => fontStack(props.fonts.family) || 'var(--font-mono)')

const pickedFamily = computed({
  get: () => props.fonts.family,
  set: (family: string): void => {
    props.fonts.setFamily(family)
  }
})
</script>

<template>
  <h4>{{ $t('editorText.title') }}</h4>
  <p class="setting-note">{{ $t('editorText.hint') }}</p>
  <label class="row">
    <span>{{ $t('editorText.font') }}</span>
    <select v-model="pickedFamily" :aria-label="$t('editorText.fontLabel')">
      <option value="">{{ $t('editorText.systemDefault') }}</option>
      <option v-for="family in installed" :key="family" :value="family">{{ family }}</option>
    </select>
  </label>
  <p class="setting-note">{{ $t('editorText.installedFonts') }}</p>
  <div class="row zoom-row">
    <span>{{ $t('editorText.zoom') }}</span>
    <span class="zoom-controls">
      <button
        class="btn btn-sm btn-icon"
        :aria-label="$t('editorText.zoomOut')"
        @click="emit('zoom', -1)"
      >
        <AppIcon name="minus" />
      </button>
      <span class="zoom-level">{{ zoomLabel }}</span>
      <button
        class="btn btn-sm btn-icon"
        :aria-label="$t('editorText.zoomIn')"
        @click="emit('zoom', 1)"
      >
        <AppIcon name="plus" />
      </button>
      <button class="btn btn-sm" @click="emit('zoom', 0)">{{ $t('shortcutCapture.reset') }}</button>
    </span>
  </div>
  <p class="setting-note">{{ $t('editorText.shortcuts', { mod }) }}</p>
  <div
    class="font-preview"
    :style="{ fontFamily: previewFace, '--diff-zoom': zoom }"
    aria-hidden="true"
  >
    <div v-for="line in PREVIEW" :key="line">{{ line }}</div>
  </div>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
<style scoped src="../Styles/EditorTextSetting.css"></style>
