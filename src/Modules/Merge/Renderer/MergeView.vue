<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Persistence } from '../../../Shared/Ports/Persistence'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { ConflictsStore } from './ConflictsStore'
import MergeActions from './MergeActions.vue'
import type { MergeStore } from './MergeStore'
import MergeTakeOverlay from './MergeTakeOverlay.vue'
import { useMergeKeys } from './useMergeKeys'
import { useMergePanes } from './useMergePanes'
import { useMergePaneSizes } from './useMergePaneSizes'
import type { Workbench } from './Workbench'

// Three panes: ours and theirs either side of the result, which is the only
// one that can be typed in.
const props = defineProps<{
  merge: MergeStore
  conflicts: ConflictsStore
  workbench: Workbench
  persistence: Persistence
}>()

const sizes = useMergePaneSizes(props.persistence)
const oursPane = ref<HTMLElement | null>(null)
const mergedPane = ref<HTMLElement | null>(null)
const theirsPane = ref<HTMLElement | null>(null)
const { create, reveal, take, takeAll, takes } = useMergePanes(
  { ours: oursPane, merged: mergedPane, theirs: theirsPane },
  props.merge,
  props.workbench
)

onMounted(create)

function stepBy(delta: number): void {
  props.merge.step(delta)
  reveal(props.merge.at)
}
function answer(choice: string): void {
  take(props.merge.at, choice)
  reveal(props.merge.at)
}

// Once the file is written the list comes back while files are left, and
// the walk ends when none is.
async function save(): Promise<void> {
  await props.merge.save()
  if (!props.merge.isSaved || !props.conflicts.isLive) return
  await props.conflicts.refresh()
  if (props.conflicts.remaining() > 0) props.conflicts.reveal()
  else await props.conflicts.end()
}

async function cancel(): Promise<void> {
  await props.merge.close()
  if (props.conflicts.isLive) await props.conflicts.end()
}

useMergeKeys(stepBy)
</script>

<template>
  <div class="merge-view">
    <div class="merge-bar band">
      <AppIcon name="git-merge" />
      <span class="merge-file">{{ merge.fileName }}</span>
      <!-- git walks the conflicted files one launch at a time, so without this
           there is no telling the third of thirty from the last. It is also the
           way back to the list once that has been dismissed. -->
      <button
        v-if="merge.isWalkShown()"
        class="merge-walk"
        :disabled="!conflicts.isLive"
        :data-tip="$t('merge.reopenTip')"
        data-testid="merge-walk"
        @click="conflicts.show()"
      >
        <AppIcon name="chevron-left" />
        {{ $t('merge.fileOf', { n: merge.position, total: merge.total }) }}
      </button>
      <MergeActions
        :remaining="merge.remaining()"
        :is-disabled="!merge.regions.length"
        @step="stepBy"
        @take="answer"
        @all="takeAll"
      />
      <span class="merge-end">
        <button class="btn btn-sm" @click="cancel">{{ $t('common.cancel') }}</button>
        <button
          class="btn btn-sm btn-primary"
          data-testid="merge-save"
          :disabled="!merge.canSave()"
          @click="save"
        >
          {{ $t('merge.save') }}
        </button>
      </span>
    </div>

    <p v-if="merge.error" class="merge-note">{{ $t('merge.unreadable') }}</p>
    <p v-else-if="merge.hasMixedEndings" class="merge-note" data-testid="merge-endings">
      {{ $t('merge.mixedEndings') }}
    </p>

    <div
      class="merge-panes"
      :class="{ resizing: sizes.isResizing.value }"
      :style="{ gridTemplateColumns: sizes.columns.value }"
    >
      <section class="merge-pane">
        <header class="merge-head band">
          {{ $t('merge.ours') }}
          <!-- Which commit a side IS, when git can say. A rebase writes no
               MERGE_HEAD, so both come back empty rather than naming the wrong
               branch. -->
          <span v-if="merge.oursName" class="merge-rev">
            {{ $t('merge.fromBranch', { name: merge.oursName }) }}
          </span>
        </header>
        <div class="merge-editor-area">
          <div ref="oursPane" class="merge-editor"></div>
          <MergeTakeOverlay side="ours" :buttons="takes.ours" @take="take($event, 'ours')" />
        </div>
      </section>
      <div class="merge-grip" @pointerdown="sizes.start('ours', $event)"></div>
      <section class="merge-pane result">
        <header class="merge-head band">
          {{ $t('merge.result') }}
          <span class="merge-hint">{{ $t('merge.editable') }}</span>
        </header>
        <div class="merge-editor-area">
          <div ref="mergedPane" class="merge-editor"></div>
        </div>
      </section>
      <div class="merge-grip" @pointerdown="sizes.start('merged', $event)"></div>
      <section class="merge-pane">
        <header class="merge-head band">
          {{ $t('merge.theirs') }}
          <span v-if="merge.theirsName" class="merge-rev">
            {{ $t('merge.fromBranch', { name: merge.theirsName }) }}
          </span>
        </header>
        <div class="merge-editor-area">
          <div ref="theirsPane" class="merge-editor"></div>
          <MergeTakeOverlay side="theirs" :buttons="takes.theirs" @take="take($event, 'theirs')" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped src="./Styles/MergeView.css"></style>
