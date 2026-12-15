<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { usePopover } from '../../../../Shared/Ui/Menu/usePopover'

withDefaults(
  defineProps<{
    tags: readonly string[]
    hidden: number
    colorFor: (tag: string) => string
    isReadOnly?: boolean
  }>(),
  { isReadOnly: false }
)
const emit = defineEmits<{ remove: [tag: string] }>()
const { open, toggle, onKeydown, backdrop } = usePopover()
</script>

<template>
  <span class="anchor more-anchor" @keydown="onKeydown">
    <button
      type="button"
      class="more-chip"
      :aria-expanded="open"
      aria-haspopup="true"
      :aria-label="$t('tagChipsField.moreTags', { count: hidden })"
      @click="toggle"
    >
      +{{ hidden }}
    </button>
    <div
      v-if="open"
      class="popover tag-more-pop"
      role="group"
      :aria-label="$t('tagChipsField.allTags')"
    >
      <span v-for="tag in tags" :key="tag" class="tag-word etag" :style="{ '--tc': colorFor(tag) }">
        <span class="tw-dot"></span>{{ tag }}
        <button
          v-if="!isReadOnly"
          type="button"
          class="x"
          :aria-label="$t('tagChipsField.removeTagLabel', { tag })"
          @click.stop="emit('remove', tag)"
        >
          <AppIcon name="x" />
        </button>
      </span>
    </div>
  </span>
  <!-- Not teleported: `.content` isolates, so a body-level backdrop covers this panel. -->
  <div
    v-if="open"
    class="popover-backdrop"
    @pointerdown="backdrop.onPointerDown"
    @click="backdrop.onClick"
  />
</template>

<style scoped src="./Styles/TagOverflowPopover.css"></style>
