<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { codeBoxes } from '../Domain/Pairing/codeBoxes'
import { normalizeCode } from '../Domain/Pairing/normalizeCode'
import type { LanStore } from './LanStore'
import type { PairingShown } from './PairingShown'

const props = defineProps<{ store: LanStore; pairing: PairingShown }>()

const GROUPS = [
  [0, 1, 2],
  [3, 4, 5]
] as const
const code = ref('')
const boxes = computed(() => codeBoxes(code.value))
const hasPasteFailed = ref(false)
const isValid = computed(() => normalizeCode(code.value) !== null)
const isReady = computed(() => props.pairing.stage === 'enter-code')

async function paste(): Promise<void> {
  const pasted = await props.store.pasteCode()
  hasPasteFailed.value = !pasted.ok
  if (pasted.ok) code.value = pasted.value.code
}

function submit(): void {
  if (isValid.value && isReady.value) void props.store.submitCode(code.value)
}
</script>

<template>
  <DialogShell
    size="medium"
    :title="$t('lan.add.title', { name: pairing.name })"
    :should-close-on-escape="false"
    @close="store.cancelPairing()"
  >
    <form class="dialog-form add-code" @submit.prevent="submit">
      <p class="dialog-note">{{ $t('lan.add.onNetwork') }}</p>
      <label class="code-label" for="lan-code">{{ $t('lan.add.codeLabel') }}</label>
      <div class="code-field">
        <div class="code-boxes">
          <input
            id="lan-code"
            v-model="code"
            class="code-input"
            maxlength="9"
            autocomplete="off"
            spellcheck="false"
            data-testid="lan-code-input"
            @input="hasPasteFailed = false"
          />
          <span v-for="(group, at) in GROUPS" :key="at" class="code-group" aria-hidden="true">
            <span
              v-for="index in group"
              :key="index"
              class="code-cell"
              :class="{ 'is-next': index === boxes.nextIndex }"
              >{{ boxes.characters[index] }}</span
            >
          </span>
        </div>
        <button type="button" class="btn btn-sm paste" @click="paste">
          <AppIcon name="clipboard" />
          {{ $t('lan.add.paste') }}
        </button>
      </div>
      <p class="dialog-note">
        {{ hasPasteFailed ? $t('lan.add.noCodeOnClipboard') : $t('lan.add.oneTry') }}
      </p>
      <div class="dialog-actions">
        <span class="spacer" />
        <button type="button" class="btn btn-ghost" @click="store.cancelPairing()">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="!isValid || !isReady">
          {{ $t('lan.add.add') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/AddCodeDialog.css"></style>
