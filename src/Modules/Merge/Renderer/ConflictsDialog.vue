<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import ConflictRow from './ConflictRow.vue'
import type { ConflictsStore } from './ConflictsStore'
import type { MergeStore } from './MergeStore'

// The files git still calls conflicted. A row is opened in the view, or
// answered whole from one side without being opened.
const props = defineProps<{ merge: MergeStore; conflicts: ConflictsStore }>()

// On the dialog's root, where the end-to-end suite looks for it. A component
// takes no data attribute as a prop, so it is bound as attributes.
const testHook: Record<string, string> = { 'data-testid': 'conflicts-dialog' }

const tally = computed(() => ({
  files: props.conflicts.rows.length,
  done: props.conflicts.doneCount()
}))
const canResolve = computed(() => props.conflicts.current()?.state === 'open')

const ERROR_KEYS = {
  gone: 'merge.error.gone',
  'take-failed': 'merge.error.take-failed',
  blocked: 'merge.error.blocked'
}
const errorKey = computed(() =>
  props.conflicts.error === '' ? '' : ERROR_KEYS[props.conflicts.error]
)

async function openRow(index: number): Promise<void> {
  props.conflicts.select(index)
  if (props.conflicts.rows[index]?.state !== 'open') return
  const shown = await props.conflicts.openRow(index)
  if (!shown) return
  props.merge.begin(shown)
  props.conflicts.hide()
}

// The row answered may be the one the view has open: main has released it,
// so the view goes.
async function takeRow(index: number, side: string): Promise<void> {
  props.conflicts.select(index)
  await props.conflicts.take(index, side)
  if (props.conflicts.isViewFileAnswered) props.merge.dismiss()
}
</script>

<template>
  <DialogShell
    width="720px"
    :title="$t('merge.conflictsTitle')"
    v-bind="testHook"
    @close="conflicts.dismiss()"
  >
    <div class="cf-band band">
      <span class="cf-tally">
        <i18n-t keypath="merge.filesResolved" tag="span">
          <template #files>
            <b>{{ $t('merge.fileCount', tally.files) }}</b>
          </template>
          <template #done>{{ tally.done }}</template>
        </i18n-t>
      </span>
      <span v-if="merge.oursName && merge.theirsName" class="cf-revs">
        {{ merge.oursName }} &#8592; {{ merge.theirsName }}
      </span>
    </div>

    <p v-if="errorKey" class="dialog-note" data-testid="conflicts-error">{{ $t(errorKey) }}</p>

    <div class="cf-well" role="listbox" :aria-label="$t('merge.conflictsTitle')">
      <ConflictRow
        v-for="(row, index) in conflicts.rows"
        :key="`${row.dir}/${row.name}`"
        :row="row"
        :is-selected="index === conflicts.at"
        :is-busy="conflicts.isBusy"
        @pick="openRow(index)"
        @take="takeRow(index, $event)"
      />
    </div>

    <template #actions>
      <span class="cf-hint">{{ $t('merge.listHint') }}</span>
      <button class="btn btn-ghost" data-testid="conflicts-close" @click="conflicts.dismiss()">
        {{ $t('common.close') }}
      </button>
      <button
        class="btn btn-primary"
        :disabled="!canResolve"
        data-testid="conflicts-resolve"
        @click="openRow(conflicts.at)"
      >
        {{ $t('merge.resolveRow') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ConflictsDialog.css"></style>
