<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { SnippetStore } from '../Library/SnippetStore'

// Confirms deleting a snippet, or a tag and, when asked, all it holds.
const props = defineProps<{ store: SnippetStore }>()

const pending = computed(() => props.store.pendingDelete)
const isTag = computed(() => pending.value?.type === 'tag')
const label = computed(() => (isTag.value ? 'tag' : 'snippet'))
const held = computed(() =>
  isTag.value && pending.value ? props.store.taggedCount(pending.value.id) : null
)
const total = computed(() => (held.value?.snippets ?? 0) + (held.value?.diffs ?? 0))
// What the tag holds, in words: only the counts that are not zero.
const carrying = computed(() =>
  [
    { key: 'snippetDeleteDialog.snippetCount', count: held.value?.snippets ?? 0 },
    { key: 'snippetDeleteDialog.diffCount', count: held.value?.diffs ?? 0 }
  ]
    .filter((part) => part.count > 0)
    .map((part) => t(part.key, { n: part.count }, part.count))
    .join(' and ')
)
const shouldDeleteEntries = ref(false)
watch(pending, () => {
  shouldDeleteEntries.value = false
})
const isDestructive = computed(() => !isTag.value || (shouldDeleteEntries.value && total.value > 0))
</script>

<template>
  <DialogShell
    v-if="pending"
    width="380px"
    :title="$t('snippetDeleteDialog.deleteTitle', { name: label })"
    :is-closable="false"
    @close="store.cancelDelete()"
  >
    <p class="dialog-note">
      <i18n-t keypath="snippetDeleteDialog.deleteThe" tag="span">
        <template #kind>{{ label }}</template>
        <template #name
          ><strong>“{{ pending.name }}”</strong></template
        >
      </i18n-t>
      {{ ' ' }}
      <template v-if="isTag && total">
        {{ $t('snippetDeleteDialog.itsOn', { carrying }) }}
        <template v-if="!shouldDeleteEntries">{{
          $t('snippetDeleteDialog.theyKeepTheRestOf')
        }}</template>
      </template>
      <template v-else-if="isTag">{{ $t('snippetDeleteDialog.nothingIsUsingIt') }}</template>
      <template v-else> {{ $t('snippetDeleteDialog.thisCanTBeUndone') }} </template>
    </p>

    <label v-if="isTag && total" class="also">
      <input v-model="shouldDeleteEntries" type="checkbox" />
      <span>{{ $t('snippetDeleteDialog.deleteCarryingToo', { carrying }) }}</span>
    </label>
    <p v-if="shouldDeleteEntries && total" class="dialog-note warn">
      {{ $t('snippetDeleteDialog.thatCanTBeUndone') }}
    </p>

    <template #actions>
      <button class="btn btn-destructive" @click="store.confirmDelete(shouldDeleteEntries)">
        {{
          isDestructive && isTag && shouldDeleteEntries
            ? $t('snippetDeleteDialog.deleteTagAnd', { total })
            : $t('snippetDeleteDialog.delete')
        }}
      </button>
      <button class="btn btn-ghost" @click="store.cancelDelete()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>
<style scoped src="./Styles/SnippetDeleteDialog.css"></style>
