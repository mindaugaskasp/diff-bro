<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import { isUpdateNeeded } from '../Domain/Peer/isUpdateNeeded'
import type { LanStore } from './LanStore'

const props = defineProps<{ store: LanStore }>()

const name = ref(props.store.name)
watch(
  () => props.store.name,
  (current) => {
    name.value = current
  }
)
onMounted(() => props.store.init())

function commitName(): void {
  const next = name.value.trim()
  if (next === '' || next === props.store.name) {
    name.value = props.store.name
  } else {
    void props.store.update({ name: next })
  }
}
</script>

<template>
  <section class="network-settings">
    <h4>{{ $t('lan.settings.title') }}</h4>
    <SettingToggle :is-checked="store.isEnabled" @change="store.update({ isEnabled: $event })">
      {{ $t('lan.settings.share') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('lan.settings.shareNote') }}</p>
    <SettingToggle
      :is-checked="store.isVisible"
      :is-disabled="!store.isEnabled"
      @change="store.update({ isVisible: $event })"
    >
      {{ $t('lan.settings.visible') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('lan.settings.visibleNote') }}</p>
    <SettingToggle
      :is-checked="store.hasPopups"
      :is-disabled="!store.isEnabled"
      @change="store.update({ hasPopups: $event })"
    >
      {{ $t('lan.settings.popups') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('lan.settings.popupsNote') }}</p>
    <label class="name-row" :class="{ off: !store.isEnabled }">
      <span class="name-label">{{ $t('lan.settings.name') }}</span>
      <input
        v-model="name"
        type="text"
        maxlength="64"
        spellcheck="false"
        :disabled="!store.isEnabled"
        data-testid="lan-name"
        @blur="commitName"
        @keydown.enter="commitName"
      />
    </label>
    <template v-if="store.isEnabled">
      <h4>{{ $t('lan.settings.people') }}</h4>
      <p v-if="!store.isOnline" class="dialog-note">{{ $t('lan.settings.noNetwork') }}</p>
      <p v-else-if="!store.peers.length" class="dialog-note">{{ $t('lan.settings.noOne') }}</p>
      <div v-else class="people" data-testid="lan-people">
        <div v-for="peer in store.peers" :key="peer.fp" class="row-2 person">
          <span class="row-2-text"
            ><span class="row-2-name">{{ peer.name }}</span></span
          >
          <span v-if="peer.isTrusted" class="status">{{ $t('lan.settings.trusted') }}</span>
          <button
            v-if="peer.isTrusted"
            type="button"
            class="btn btn-sm btn-ghost"
            @click="store.askToStop(peer)"
          >
            {{ $t('lan.stop.button') }}
          </button>
          <span v-else-if="isUpdateNeeded(peer)" class="status">{{ $t('lan.needsUpdate') }}</span>
          <button
            v-if="!peer.isTrusted"
            type="button"
            class="btn btn-sm"
            :disabled="isUpdateNeeded(peer)"
            @click="store.add(peer)"
          >
            {{ $t('lan.add.button') }}
          </button>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped src="./Styles/NetworkSettings.css"></style>
