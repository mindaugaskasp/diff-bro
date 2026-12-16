<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import FingerprintText from './FingerprintText.vue'
import type { Nearby, NearbyPeer } from './Nearby'
import NearbyPeople from './NearbyPeople.vue'
import type { Recipient } from './Recipient'
import RecipientPicker from './RecipientPicker.vue'
import ShareButtons from './ShareButtons.vue'
import type { SharingStore } from './SharingStore'
import { useRecipientPicker } from './useRecipientPicker'
import { useShareNetwork } from './useShareNetwork'

// The recipient picker, with the first-time key exchange built in. The
// keypairs are made on first use.
const props = defineProps<{
  store: SharingStore
  nearby: Nearby
  isUpdateNeeded: (peer: NearbyPeer) => boolean
}>()

const recipients = ref<Recipient[]>([])
const ownFingerprint = ref('')
const picker = useRecipientPicker(recipients)
const { isOffered, reachable, noteKey } = useShareNetwork(
  picker,
  () => props.store.snippet !== null,
  props.nearby
)
const peopleNearby = computed(() => {
  const query = picker.query.value.trim().toLowerCase()
  return props.nearby.nearby().filter((peer) => peer.name.toLowerCase().includes(query))
})
const isPicking = computed(() => recipients.value.length > 0 || props.nearby.nearby().length > 0)

const close = (): void => {
  props.store.dismiss()
}

// DialogShell takes Escape on the window in the capture phase and stops it,
// so the search field never sees it: this dialog opts out of that and owns
// the two-stage Escape itself, wherever focus is inside it.
function onEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !isPicking.value || props.nearby.pairing) return
  event.stopPropagation()
  if (recipients.value.length === 0) close()
  else picker.isKeyConsumed(event, { onClose: close })
}

async function refresh(preferred?: string | null): Promise<void> {
  await props.store.refreshTrusted()
  recipients.value = props.store.trusted
  picker.reconcile(preferred)
}

onMounted(async () => {
  window.addEventListener('keydown', onEscape, true)
  ownFingerprint.value = (await props.store.ownKey()).fingerprint
  await refresh()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onEscape, true)
})

watch(
  () => props.nearby.lastAdded,
  (added) => {
    if (added) void refresh(added.isMine ? added.fp : undefined)
  }
)
// The list is read again once the naming dialog closes.
watch(
  () => props.store.pendingKey,
  (pending, before) => {
    if (before && !pending) void refresh(props.store.lastAdded)
  }
)

const makeFile = (): void => void props.store.shareTo(picker.selected.value)
const emailIt = (): void => void props.store.emailTo(picker.selected.value, picker.picked.value)
// Enter in the search field reaches here with nothing picked.
function submit(): void {
  if (!picker.canSubmit.value) return
  if (picker.hasEveryEmail.value) emailIt()
  else makeFile()
}
</script>

<template>
  <!-- Normal case: at least one trusted recipient exists. -->
  <DialogShell
    v-if="isPicking"
    size="medium"
    :title="$t(store.snippet ? 'lan.share.titleSnippet' : 'share.diffDialog.shareDiff')"
    :should-close-on-escape="false"
    @close="close"
  >
    <form class="dialog-form" @submit.prevent="submit">
      <div class="field-label">{{ $t('share.diffDialog.sealFor') }}</div>
      <RecipientPicker
        :picker="picker"
        :reachable="reachable"
        :is-bare="!recipients.length"
        has-email-filter
        @submit="submit"
        @close="close"
        @add="store.addKey()"
      >
        <NearbyPeople
          v-if="peopleNearby.length"
          :peers="peopleNearby"
          :nearby="nearby"
          :is-update-needed="isUpdateNeeded"
        />
      </RecipientPicker>
      <p v-if="noteKey" class="dialog-note">{{ $t(noteKey) }}</p>
      <p v-else class="dialog-note">
        {{ $t('share.diffDialog.sealedFor', picker.picked.value.length) }}
        {{ $t('share.diffDialog.sameExpiry') }}
      </p>
      <ShareButtons
        :picker="picker"
        :is-network="isOffered"
        :is-snippet="store.snippet !== null"
        :is-sending="store.isSending"
        @send="store.sendTo(picker.selected.value)"
        @email="emailIt"
        @file="makeFile"
        @address="store.openTrusted()"
        @close="close"
      />
    </form>
  </DialogShell>

  <!-- First-time setup: no trusted keys yet. -->
  <DialogShell
    v-else
    size="medium"
    :title="$t('share.diffDialog.shareDiffOneTimeSetup')"
    @close="close"
  >
    <p class="dialog-note">
      <i18n-t keypath="share.diffDialog.sealedIntro" tag="span">
        <template #fp
          ><code><FingerprintText :fingerprint="ownFingerprint" /></code
        ></template>
      </i18n-t>
    </p>

    <div class="step">
      <span class="badge">1</span>
      <div class="step-body">
        <strong>{{ $t('share.diffDialog.giveThemYourKey') }}</strong>
        <span class="step-hint">{{ $t('share.diffDialog.nameItAndSendIt') }}</span>
      </div>
      <button type="button" class="btn btn-sm" @click="store.openKeyDialog()">
        {{ $t('share.diffDialog.shareMyKey') }}
      </button>
    </div>

    <div class="step">
      <span class="badge">2</span>
      <div class="step-body">
        <strong>{{ $t('share.diffDialog.addTheirKey') }}</strong>
        <span class="step-hint">
          <i18n-t keypath="share.diffDialog.openTheirKey" tag="span">
            <template #ext><code>.diffbrokey</code></template>
          </i18n-t>
        </span>
      </div>
      <button
        type="button"
        class="btn btn-sm"
        :aria-label="$t('keysPanel.addFromClipboardLabel')"
        @click="store.pasteKey()"
      >
        {{ $t('keysPanel.addFromClipboard') }}
      </button>
      <button type="button" class="btn btn-sm btn-primary" @click="store.addKey()">
        {{ $t('share.diffDialog.addTheirKey2') }}
      </button>
    </div>

    <p class="dialog-note">
      {{ $t('share.diffDialog.asSoonAsTheirKey') }}
    </p>
    <template #actions>
      <button type="button" class="btn" @click="close">{{ $t('common.cancel') }}</button>
    </template>
  </DialogShell>
</template>
<style scoped src="./Styles/ShareDiffDialog.css"></style>
