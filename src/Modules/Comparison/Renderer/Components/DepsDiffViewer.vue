<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { diffLocks } from '../../Domain/Lockfile/diffLocks'
import type { ViewerDesk } from '../Viewer/ViewerDesk'
import DepsStatusBand from './DepsStatusBand.vue'
import PaneLabels from './PaneLabels.vue'

// Dependencies as dependencies: one row a package that moved, what the
// reader asked for first. The lockfile's text stays one toggle away.
const props = defineProps<{ desk: ViewerDesk }>()
const store = props.desk.comparison()

const STEP_KEYS: Readonly<Record<string, string | undefined>> = {
  major: 'depsDiffViewer.step.major',
  minor: 'depsDiffViewer.step.minor',
  patch: 'depsDiffViewer.step.patch'
}
const stepKey = (step: string | null): string | undefined => STEP_KEYS[step ?? '']

const moved = computed(() => {
  const pair = store.lockPair()
  return pair ? diffLocks(pair.left, pair.right) : null
})

// Transitive changes are the bulk of any lockfile move and are rarely what
// the reader came for, so they fold away until asked for.
const isShowingTransitive = ref(false)
const rows = computed(() => {
  const every = moved.value?.rows ?? []
  const isWhole = isShowingTransitive.value || moved.value?.hasDirectSplit !== true
  return isWhole ? every : every.filter((row) => row.isDirect)
})
const hiddenCount = computed(() => (moved.value?.rows.length ?? 0) - rows.value.length)

const box = ref<HTMLElement | null>(null)
props.desk.captureRegion(box)
</script>

<template>
  <div v-if="moved" class="deps-diff">
    <div class="deps-bar band">
      <span class="deps-title">{{ $t('depsDiffViewer.packages') }}</span>
      <button
        v-if="hiddenCount > 0"
        class="btn btn-sm"
        data-testid="deps-transitive"
        @click="isShowingTransitive = !isShowingTransitive"
      >
        <AppIcon name="list" />
        {{ $t('depsDiffViewer.showCarried', hiddenCount) }}
      </button>
      <button
        v-else-if="isShowingTransitive && moved.hasDirectSplit"
        class="btn btn-sm"
        data-testid="deps-transitive"
        @click="isShowingTransitive = false"
      >
        <AppIcon name="list" />
        {{ $t('depsDiffViewer.askedForOnly') }}
      </button>
    </div>

    <PaneLabels :store="store" />
    <div v-if="moved.isIdentical" class="identical-row">
      <AppIcon name="check" class="ok" />
      <span>{{ $t('depsDiffViewer.noDependencyChanged') }}</span>
    </div>

    <div v-else ref="box" class="deps-rows">
      <div
        v-for="(row, place) in rows"
        :key="`${row.name}-${place}`"
        class="deps-row"
        :class="row.status"
      >
        <span class="deps-name">{{ row.name }}</span>
        <span v-if="row.isDirect" class="deps-tag">{{ $t('depsDiffViewer.direct') }}</span>
        <span v-if="row.isDev" class="deps-tag">{{ $t('depsDiffViewer.dev') }}</span>
        <span class="deps-move">
          <span v-if="row.from" class="del">{{ row.from }}</span>
          <template v-if="row.from && row.to">&nbsp;→&nbsp;</template>
          <span v-if="row.to" class="add">{{ row.to }}</span>
        </span>
        <span v-if="stepKey(row.step)" class="deps-step btn-count">
          {{ $t(stepKey(row.step) ?? '') }}
        </span>
        <span v-if="row.isLicenseChanged" class="deps-license">{{ row.license }}</span>
      </div>
    </div>

    <DepsStatusBand :moved="moved" />
  </div>
</template>

<style scoped src="../Styles/DepsDiffViewer.css"></style>
