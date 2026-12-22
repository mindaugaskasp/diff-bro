<script setup lang="ts">
import { computed } from 'vue'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { useCopyFeedback } from '../../../Shared/Ui/Control/useCopyFeedback'
import { formatCode } from '../Domain/Pairing/formatCode'
import type { LanStore } from './LanStore'
import { useCountdown } from './useCountdown'
import type { PairingShown } from './PairingShown'

const props = defineProps<{ store: LanStore; pairing: PairingShown; copyText: CopyText }>()

const COPIED_MS = 2000
const shownCode = computed(() => formatCode(props.pairing.code ?? ''))
const remaining = useCountdown(() => props.pairing.expiresAt ?? 0)
const { copied, flash } = useCopyFeedback(COPIED_MS)

async function copy(): Promise<void> {
  await props.copyText(props.pairing.code ?? '')
  flash()
}
</script>

<template>
  <DialogShell
    size="medium"
    :title="$t('lan.code.title', { name: pairing.name })"
    :should-close-on-escape="false"
    @close="store.cancelPairing()"
  >
    <div class="show-code">
      <p class="dialog-note">{{ $t('lan.code.share') }}</p>
      <button
        type="button"
        class="code-box"
        :class="{ copied }"
        :aria-label="$t('lan.code.copy')"
        :data-tip="$t('lan.code.clickToCopy')"
        data-testid="lan-code"
        @click="copy"
      >
        <span class="code">{{ shownCode }}</span>
        <span v-if="copied" class="hint copied-hint"
          ><AppIcon name="check" />{{ $t('lan.code.copied') }}</span
        >
        <span v-else class="hint"><AppIcon name="copy" /></span>
      </button>
      <i18n-t keypath="lan.code.expires" tag="p" class="dialog-note expires">
        <template #time
          ><span class="time">{{ remaining }}</span></template
        >
      </i18n-t>
    </div>
    <template #actions>
      <span class="spacer" />
      <button type="button" class="btn" @click="store.cancelPairing()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ShowCodeDialog.css"></style>
