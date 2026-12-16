<script setup lang="ts">
import { computed } from 'vue'
import { type Comparable, PaneLabels } from '../../../Modules/Comparison/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { useCommands } from '../Command/useCommands'
import { editorViews as EditorViews } from '../Editor/editorViews'
import { useDiffStore } from './useDiffStore'

const store = useDiffStore()
const commands = useCommands()

const props = withDefaults(
  defineProps<{
    name: string
    // The side still empty.
    missing: 'left' | 'right'
    comparable?: Comparable | null
  }>(),
  { comparable: null }
)

const emit = defineEmits<{ pick: [side: 'left' | 'right'] }>()

const paneOrder = computed(() =>
  props.missing === 'left' ? ['open', 'loaded'] : ['loaded', 'open']
)
const viewable = computed(() => {
  const shown = props.comparable
  if (shown?.kind !== 'text' || typeof shown['text'] !== 'string') return null
  const language = shown['language']
  return { text: shown['text'], language: typeof language === 'string' ? language : '' }
})
</script>

<template>
  <div class="waiting">
    <PaneLabels class="waiting-labels" :store="store" />
    <template v-for="pane in paneOrder" :key="pane">
      <section v-if="pane === 'loaded'" class="wait-pane loaded">
        <EditorViews.SingleFileView v-if="viewable" :comparable="viewable" />
        <div v-else class="wait-slot filled">
          <span class="wait-tag">{{ $t('app.waiting.loaded') }}</span>
          <span class="wait-name">{{ name }}</span>
        </div>
      </section>
      <section v-else-if="store.readingSide === missing" class="wait-pane reading">
        <p class="pane-status">{{ $t('app.waiting.reading') }}</p>
      </section>
      <section v-else class="wait-pane open" :data-tour="`pane-${missing}`">
        <button
          type="button"
          class="wait-slot open"
          :aria-label="$t('app.waiting.chooseSide', { side: $t(`common.${missing}`) })"
          @click="emit('pick', missing)"
        >
          <AppIcon name="plus" />
          <span class="wait-title">{{ $t('app.waiting.title') }}</span>
          <span class="wait-label">{{
            $t('app.waiting.dropSide', { side: $t(`common.${missing}`) })
          }}</span>
        </button>
        <div class="wait-actions">
          <button type="button" class="btn choose-file" @click="emit('pick', missing)">
            <AppIcon name="folder-open" />
            <span>{{ $t('app.waiting.chooseFile') }}</span>
          </button>
          <button type="button" class="btn compare-text" @click="commands.run('compare-with-text')">
            <AppIcon name="edit" />
            <span>{{ $t('app.waiting.compareWithText') }}</span>
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped src="./Styles/WaitingForSecond.css"></style>
