<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { TagChipsField } from '../../../Modules/Snippets/renderer'
import { presentOf } from '../../../Shared/Kernel/presentOf'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { useSaveDiffSubmit } from './useSaveDiffSubmit'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { TTL_OPTIONS } from './vaultViews'

// What the chips field exposes, read on a save.
interface TagChips {
  readonly tags: readonly string[]
  readonly newColors: () => Record<string, string>
}

const snippets = useSnippetStore()
const { initial, title, submitLabel, submit, cancel } = useSaveDiffSubmit()

// Read before the tag field mounts: it takes its chips from `initial` once.
const start = initial()
const name = ref(start.name)
// Hours until the diff deletes itself; KEPT holds it until it is deleted by hand.
const KEPT = 0
const keep = ref(start.secure ? start.ttl : KEPT)
const startTags = start.tags
const nameInput = useTemplateRef<HTMLInputElement>('nameInput')
const tagField = useTemplateRef<TagChips>('tagField')

onMounted(async () => {
  nameInput.value?.focus()
  await nextTick()
  nameInput.value?.select()
})

async function onSubmit(): Promise<void> {
  const field = presentOf(tagField.value, 'the tag field')
  await submit({
    name: name.value.trim(),
    ttlHours: keep.value === KEPT ? null : keep.value,
    tags: [...field.tags],
    colors: field.newColors()
  })
}
</script>

<template>
  <DialogShell size="small" :title="title" :should-close-on-escape="false" @close="cancel">
    <form class="dialog-form" @submit.prevent="onSubmit">
      <label>
        {{ $t('saveDiffDialog.name') }}
        <input ref="nameInput" v-model="name" type="text" spellcheck="false" />
      </label>
      <TagChipsField ref="tagField" :store="snippets" :initial="startTags" />
      <label>
        {{ $t('saveDiffDialog.keep') }}
        <select v-model.number="keep">
          <option :value="KEPT">{{ $t('saveDiffDialog.untilDeleted') }}</option>
          <option v-for="option in TTL_OPTIONS" :key="option.hours" :value="option.hours">
            {{ option.label }}
          </option>
        </select>
      </label>
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="cancel">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary">
          {{ submitLabel }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>
