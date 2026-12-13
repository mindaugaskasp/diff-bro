<script setup lang="ts">
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import type { SnippetStore } from '../Library/SnippetStore'
import { type FillDesk, useSnippetFill } from './useSnippetFill'

const props = defineProps<{ store: SnippetStore; desk: FillDesk }>()

const { name, vars, values, copyFilled, close } = useSnippetFill(props.store, props.desk)
// Held in script so the literal braces do not close the mustache early.
const marker = '{{…}}'
</script>

<template>
  <DialogShell
    width="440px"
    tour="fill-dialog"
    :title="$t('snippetFillDialog.fillInTitle', { name })"
    @close="close"
  >
    <form class="dialog-form" @submit.prevent="copyFilled">
      <p class="dialog-note">
        {{ $t('snippetFillDialog.thisPromptHasPlaceholdersFill') }}
        <code>{{ marker }}</code> {{ $t('snippetFillDialog.marker') }}
      </p>
      <label v-for="(blank, index) in vars" :key="blank" class="fill-row">
        <span class="fill-name">{{ blank }}</span>
        <input
          v-model="values[blank]"
          type="text"
          spellcheck="false"
          :autofocus="index === 0"
          :placeholder="`value for ${blank}`"
        />
      </label>
      <div class="dialog-actions">
        <button type="submit" class="btn btn-primary">
          {{ $t('snippetFillDialog.copyFilled') }}
        </button>
        <button type="button" class="btn btn-ghost" @click="close">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/SnippetFillDialog.css"></style>
