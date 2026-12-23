<script setup lang="ts">
import { onMounted, ref, useTemplateRef, watch } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { AnchorBox } from '../../../../Shared/Ui/Menu/AnchorBox'
import { placeByAnchor } from '../../../../Shared/Ui/Menu/placeByAnchor'
import { TAG_PALETTE } from '../../Domain/Tag/tagPalette'
import type { SnippetStore } from '../Library/SnippetStore'

// Rename, recolour, export or delete one tag, beside the header it was asked from.
const props = defineProps<{ store: SnippetStore; name: string; anchor: AnchorBox }>()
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

const panel = useTemplateRef<HTMLElement>('panel')
const field = useTemplateRef<HTMLElement>('field')
const where = ref({ left: '0px', top: '0px' })
function place(): void {
  const box = presentOf(panel.value, 'the tag popover').getBoundingClientRect()
  const spot = placeByAnchor({
    anchor: props.anchor,
    panel: { w: box.width, h: box.height },
    view: { w: window.innerWidth, h: window.innerHeight }
  })
  where.value = { left: `${spot.x.toString()}px`, top: `${spot.y.toString()}px` }
}
onMounted(() => {
  place()
  presentOf(field.value, 'the tag name field').focus()
})
watch(() => props.anchor, place, { flush: 'post' })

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
    <div
      ref="panel"
      class="manage"
      role="dialog"
      :aria-label="$t('tagManagePopover.manageTag')"
      :style="where"
      @click.stop
    >
      <div class="manage-head">
        <span class="manage-title">{{ $t('tagManagePopover.manageTag') }}</span>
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
        ref="field"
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
          class="swatch hit-xs"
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
