<script setup lang="ts">
import { ref, watch } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { TAG_PALETTE } from '../../Domain/Tag/tagPalette'
import type { SnippetStore } from '../Library/SnippetStore'

// Rename, recolour, export or delete one tag.
const props = defineProps<{ store: SnippetStore; name: string }>()
const emit = defineEmits<{ close: [] }>()

const renameValue = ref(props.name)
const color = ref(props.store.colorOf(props.name))
watch(
  () => props.name,
  (name) => {
    renameValue.value = name
    color.value = props.store.colorOf(name)
  }
)

function applyRename(): void {
  const renamed = renameValue.value.trim().toLowerCase()
  if (renamed !== '' && renamed !== props.name) props.store.renameTag(props.name, renamed)
  emit('close')
}
function applyColor(picked: string): void {
  props.store.recolorTag(props.name, picked)
  color.value = picked
}
function remove(): void {
  props.store.requestDelete('tag', props.name, props.name)
  emit('close')
}
function exportTag(): void {
  props.store.askExport({ tag: props.name })
  emit('close')
}
</script>

<template>
  <div class="manage-backdrop" @click="emit('close')">
    <div class="manage" role="dialog" :aria-label="$t('tagManagePopover.manageTag')" @click.stop>
      <div class="manage-head">
        <span>{{ $t('tagManagePopover.manageTag') }}</span>
        <button
          class="dialog-close"
          :data-tip="$t('common.close')"
          :aria-label="$t('common.close')"
          @click="emit('close')"
        >
          <AppIcon name="x" />
        </button>
      </div>
      <input
        v-model="renameValue"
        class="rename"
        type="text"
        spellcheck="false"
        :placeholder="$t('tagManagePopover.tagName')"
        :aria-label="$t('tagManagePopover.tagName')"
        @keyup.enter="applyRename"
      />
      <div class="swatches">
        <button
          v-for="swatch in TAG_PALETTE"
          :key="swatch"
          class="swatch"
          :style="{ background: swatch }"
          :aria-pressed="color === swatch"
          :data-tip="swatch"
          :aria-label="$t('tagManagePopover.useColour', { colour: swatch })"
          @click="applyColor(swatch)"
        ></button>
      </div>
      <div class="manage-actions">
        <button class="btn btn-sm btn-danger" @click="remove">
          {{ $t('tagManagePopover.deleteTag') }}
        </button>
        <span class="spacer" />
        <button class="btn btn-sm" @click="exportTag">{{ $t('tagManagePopover.export') }}</button>
        <button class="btn btn-sm btn-primary" @click="applyRename">
          {{ $t('tagManagePopover.rename') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./Styles/TagManagePopover.css"></style>
