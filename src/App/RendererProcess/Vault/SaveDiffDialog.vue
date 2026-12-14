<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { TagChipsField } from '../../../Modules/Snippets/renderer'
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
// Secure = auto-expiring (the app's default). Off keeps the diff indefinitely.
const isSecure = ref(start.secure)
const ttl = ref(start.ttl)
const startTags = start.tags
const nameInput = useTemplateRef<HTMLInputElement>('nameInput')
const tagField = useTemplateRef<TagChips>('tagField')

onMounted(async () => {
  nameInput.value?.focus()
  await nextTick()
  nameInput.value?.select()
})

async function onSubmit(): Promise<void> {
  const fields = [tagField.value].filter((field) => field !== null)
  await submit({
    name: name.value.trim(),
    ttlHours: isSecure.value ? ttl.value : null,
    tags: fields.flatMap((field) => [...field.tags]),
    colors: Object.fromEntries(fields.flatMap((field) => Object.entries(field.newColors())))
  })
}
</script>

<template>
  <DialogShell width="340px" :title="title" @close="cancel">
    <form class="dialog-form" @submit.prevent="onSubmit">
      <label>
        {{ $t('saveDiffDialog.name') }}
        <input ref="nameInput" v-model="name" type="text" spellcheck="false" />
      </label>
      <TagChipsField ref="tagField" :store="snippets" :initial="startTags" />
      <label class="toggle">
        <input v-model="isSecure" type="checkbox" />
        <i18n-t keypath="saveDiffDialog.secureHint" tag="span">
          <template #label
            ><strong>{{ $t('saveDiffDialog.secure') }}</strong></template
          >
        </i18n-t>
      </label>
      <label>
        {{ $t('saveDiffDialog.expiresAfter') }}
        <select v-model.number="ttl" :disabled="!isSecure">
          <option v-for="option in TTL_OPTIONS" :key="option.hours" :value="option.hours">
            {{ option.label }}
          </option>
        </select>
      </label>
      <p class="dialog-note secure-note">
        <span :class="{ off: !isSecure }">{{
          $t('saveDiffDialog.deletesItselfAutomaticallyA')
        }}</span>
        <span :class="{ off: isSecure }">{{ $t('saveDiffDialog.keptUntilYouDelete') }}</span>
      </p>
      <div class="dialog-actions">
        <button type="submit" class="btn btn-primary">
          {{ submitLabel }}
        </button>
        <button type="button" class="btn btn-ghost" @click="cancel">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/SaveDiffDialog.css"></style>
