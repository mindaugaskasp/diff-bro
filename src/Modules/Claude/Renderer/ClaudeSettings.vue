<script setup lang="ts">
import { onMounted } from 'vue'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import type { Scope } from '../Domain/Grant/Grant'
import { SCOPES } from '../Domain/Grant/scopes'
import ClaudeActivity from './ClaudeActivity.vue'
import ClaudeSetup from './ClaudeSetup.vue'
import type { ClaudeStore } from './ClaudeStore'

const props = defineProps<{
  store: ClaudeStore
  age: (when: number) => string
  copyText: CopyText
}>()

onMounted(() => props.store.loadConnection())

const SCOPE_KEYS: Readonly<Record<Scope, string>> = {
  snippets: 'claude.scope.snippets',
  diffs: 'claude.scope.diffs',
  compare: 'claude.scope.compare',
  proposeSnippets: 'claude.scope.proposeSnippets',
  proposeDiffs: 'claude.scope.proposeDiffs'
}

const onMaster = (isOn: boolean): void => {
  if (isOn) props.store.requestEnable()
  else void props.store.disable()
}
</script>

<template>
  <section class="claude-settings">
    <h4>{{ $t('claude.settings.title') }}</h4>

    <SettingToggle
      :is-checked="store.isEnabled() || store.isConfirming"
      :is-disabled="!store.connection"
      @change="onMaster"
    >
      {{ $t('claude.settings.enable') }}
    </SettingToggle>
    <p class="setting-note">
      {{ $t(store.isEnabled() ? 'claude.settings.warningRead' : 'claude.settings.offNote') }}
    </p>

    <div
      v-if="store.isConfirming"
      class="claude-warning"
      role="alertdialog"
      aria-labelledby="claude-warning-title"
    >
      <p id="claude-warning-title" class="claude-warning-title">
        {{ $t('claude.settings.warningTitle') }}
      </p>
      <ul>
        <li>{{ $t('claude.settings.warningRead') }}</li>
        <li>{{ $t('claude.settings.warningNever') }}</li>
        <li>{{ $t('claude.settings.warningReview') }}</li>
        <li>{{ $t('claude.settings.warningRevoke') }}</li>
      </ul>
      <div class="claude-warning-actions">
        <button type="button" class="btn btn-sm btn-ghost" @click="store.cancelEnable()">
          {{ $t('common.cancel') }}
        </button>
        <button type="button" class="btn btn-sm btn-primary" @click="store.confirmEnable()">
          {{ $t('claude.settings.confirm') }}
        </button>
      </div>
    </div>

    <p v-if="store.error || store.connection?.hasKeyError" class="claude-error">
      {{ $t('claude.settings.keyError') }}
    </p>

    <template v-if="store.isEnabled() && store.connection">
      <h4>{{ $t('claude.settings.scopesTitle') }}</h4>
      <SettingToggle
        v-for="scope in SCOPES"
        :key="scope"
        :is-checked="store.scopes()[scope]"
        @change="store.setScope(scope, $event)"
      >
        {{ $t(SCOPE_KEYS[scope]) }}
      </SettingToggle>

      <ClaudeSetup :store="store" :setup="store.connection.setup" :copy-text="copyText" />
      <ClaudeActivity :store="store" :age="age" />
    </template>
  </section>
</template>

<style scoped src="./Styles/SettingsHeading.css"></style>
<style scoped src="./Styles/ClaudeSettings.css"></style>
