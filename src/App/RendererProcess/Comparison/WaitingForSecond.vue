<script setup lang="ts">
import { computed } from 'vue'
import { type Comparable, PaneLabels } from '../../../Modules/Comparison/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import SingleFileView from './SingleFileView.vue'
import { useDiffStore } from './useDiffStore'

const store = useDiffStore()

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
        <SingleFileView v-if="viewable" :comparable="viewable" />
        <div v-else class="wait-slot filled">
          <span class="wait-tag">{{ $t('app.waiting.loaded') }}</span>
          <span class="wait-name">{{ name }}</span>
        </div>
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
        <p class="wait-hint">{{ $t('app.waiting.hint') }}</p>
      </section>
    </template>
  </div>
</template>

<style scoped src="./Styles/WaitingForSecond.css"></style>
