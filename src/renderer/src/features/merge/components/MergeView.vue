<script setup>
// Resolving a merge the way a merge is read: the two commits either side, the
// file you are producing in the middle, and that middle one is yours to type in.
import { onMounted, ref } from 'vue'
import { useMergeStore } from '../mergeStore'
import { useConflictsStore } from '../conflictsStore'
import { useMergePanes } from '../useMergePanes'
import { useMergePaneSizes } from '../useMergePaneSizes'
import { useMergeKeys } from '../useMergeKeys'
import MergeActions from './MergeActions.vue'
import MergeTakeOverlay from './MergeTakeOverlay.vue'
import AppIcon from '../../../../../Shared/Ui/AppIcon.vue'

const merge = useMergeStore()
const conflicts = useConflictsStore()
const sizes = useMergePaneSizes()
const oursEl = ref(null)
const resultEl = ref(null)
const theirsEl = ref(null)
const { create, reveal, take, takeAll, takes } = useMergePanes(
  { ours: oursEl, result: resultEl, theirs: theirsEl },
  merge
)

onMounted(create)

const go = (delta) => {
  merge.step(delta)
  reveal(merge.at)
}
const answer = (choice) => {
  take(merge.at, choice)
  reveal(merge.at)
}
// Saving hands one file back and returns the reader to the list rather than to
// whatever git asks for next — the list is where the remaining work is. With
// nothing left, the walk is over: the list goes, and main forgets it.
async function onSave() {
  if (!(await merge.save())) return
  if (!conflicts.live) return
  await conflicts.refresh()
  if (conflicts.remaining) conflicts.reveal()
  else await conflicts.end()
}

// Declining the file git asked about abandons the walk, so nothing may be left
// pointing at that repository.
async function onCancel() {
  await merge.close()
  if (conflicts.live) await conflicts.end()
}
useMergeKeys(go)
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
        v-if="merge.showsWalk"
        class="merge-walk"
        :disabled="!conflicts.live"
        :data-tip="$t('merge.reopenTip')"
        data-testid="merge-walk"
        @click="conflicts.show()"
      >
        <AppIcon name="chevron-left" />
        {{ $t('merge.fileOf', { n: merge.position, total: merge.total }) }}
      </button>
      <MergeActions
        :remaining="merge.remaining"
        :disabled="!merge.regions.length"
        @step="go"
        @take="answer"
        @all="takeAll"
      />
      <span class="merge-end">
        <button class="btn btn-sm" @click="onCancel">{{ $t('common.cancel') }}</button>
        <button
          class="btn btn-sm btn-primary"
          data-testid="merge-save"
          :disabled="!merge.canSave"
          @click="onSave"
        >
          {{ $t('merge.save') }}
        </button>
      </span>
    </div>

    <p v-if="merge.error" class="merge-note">{{ $t('merge.unreadable') }}</p>
    <p v-else-if="merge.mixedEndings" class="merge-note" data-testid="merge-endings">
      {{ $t('merge.mixedEndings') }}
    </p>

    <div
      class="merge-panes"
      :class="{ resizing: sizes.resizing.value }"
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
          <div ref="oursEl" class="merge-editor"></div>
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
          <div ref="resultEl" class="merge-editor"></div>
        </div>
      </section>
      <div class="merge-grip" @pointerdown="sizes.start('result', $event)"></div>
      <section class="merge-pane">
        <header class="merge-head band">
          {{ $t('merge.theirs') }}
          <span v-if="merge.theirsName" class="merge-rev">
            {{ $t('merge.fromBranch', { name: merge.theirsName }) }}
          </span>
        </header>
        <div class="merge-editor-area">
          <div ref="theirsEl" class="merge-editor"></div>
          <MergeTakeOverlay side="theirs" :buttons="takes.theirs" @take="take($event, 'theirs')" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped src="./styles/MergeView.css"></style>
