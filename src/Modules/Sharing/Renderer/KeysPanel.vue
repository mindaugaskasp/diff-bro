<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { keyNameProblem } from '../Domain/KeyName/keyNameProblem'
import FingerprintText from './FingerprintText.vue'
import KeyIdenticon from './KeyIdenticon.vue'
import type { SharingStore } from './SharingStore'
import TrustedKeyList from './TrustedKeyList.vue'

const props = withDefaults(defineProps<{ store: SharingStore; search?: string }>(), {
  search: ''
})
defineEmits<{ clearSearch: [] }>()
const fingerprint = ref('')
const label = ref('')

// A key with no usable name yet is named first, in its own dialog.
function sendKey(send: (name: string) => Promise<void>): void {
  if (keyNameProblem(label.value)) props.store.openKeyDialog()
  else void send(label.value)
}

onMounted(async () => {
  void props.store.refreshTrusted()
  const own = await props.store.ownKey()
  fingerprint.value = own.fingerprint
  label.value = own.label
})
</script>

<template>
  <div class="keys-panel">
    <section class="key-card">
      <div class="key-ident">
        <KeyIdenticon :fingerprint="fingerprint" class="key-mark" />
        <span class="key-text">
          <span class="key-title">{{ $t('keysPanel.yourKey') }}</span>
          <FingerprintText class="key-fp" :fingerprint="fingerprint" />
        </span>
      </div>
      <div class="key-actions">
        <button type="button" class="btn btn-sm" @click="sendKey(store.emailKey)">
          <AppIcon name="mail" />{{ $t('keysPanel.email') }}
        </button>
        <button type="button" class="btn btn-sm" @click="sendKey(store.copyKey)">
          <AppIcon name="copy" />{{ $t('common.copy') }}
        </button>
        <button type="button" class="btn btn-sm" @click="sendKey(store.exportKey)">
          <AppIcon name="save" />{{ $t('keysPanel.export') }}
        </button>
      </div>
    </section>

    <section v-if="store.trusted.length" class="trusted">
      <div class="trusted-head">
        <h3>
          {{ $t('keysPanel.trusted') }} <span class="count-chip">{{ store.trusted.length }}</span>
        </h3>
        <button
          type="button"
          class="btn btn-sm"
          :aria-label="$t('keysPanel.addLabel')"
          @click="store.addKey()"
        >
          <AppIcon name="plus" />{{ $t('keysPanel.add') }}
        </button>
        <button
          type="button"
          class="btn btn-sm btn-square"
          :aria-label="$t('keysPanel.addFromClipboard')"
          :data-tip="$t('keysPanel.addFromClipboardTip')"
          @click="store.pasteKey()"
        >
          <AppIcon name="clipboard" />
        </button>
      </div>
      <TrustedKeyList :store="store" :query="search" @clear-search="$emit('clearSearch')" />
    </section>

    <section v-else class="first-swap">
      <h3>{{ $t('keysPanel.shareWithSomeone') }}</h3>
      <ol class="steps">
        <li><span class="num">1</span>{{ $t('keysPanel.stepSend') }}</li>
        <li><span class="num">2</span>{{ $t('keysPanel.stepAdd') }}</li>
      </ol>
      <div class="key-actions">
        <button type="button" class="btn btn-sm" @click="sendKey(store.emailKey)">
          <AppIcon name="mail" />{{ $t('keysPanel.sendMyKey') }}
        </button>
        <button type="button" class="btn btn-sm" @click="store.addKey()">
          <AppIcon name="plus" />{{ $t('keysPanel.addTheirKey') }}
        </button>
        <button
          type="button"
          class="btn btn-sm"
          :data-tip="$t('keysPanel.addFromClipboardTip')"
          @click="store.pasteKey()"
        >
          <AppIcon name="clipboard" />{{ $t('keysPanel.addFromClipboard') }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped src="./Styles/KeysPanel.css"></style>
