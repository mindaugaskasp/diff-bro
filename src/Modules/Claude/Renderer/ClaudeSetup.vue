<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import ClaudeAppRow from './ClaudeAppRow.vue'
import type { ClaudeStore, Connection, Target } from './ClaudeStore'

const props = defineProps<{
  store: ClaudeStore
  setup: Connection['setup']
  copyText: CopyText
}>()

onMounted(() => props.store.loadApps())

const OUTCOME_KEYS: Readonly<Record<Target, Readonly<Record<string, string>>>> = {
  code: { ok: 'claude.settings.doneCode', 'cli-failed': 'claude.settings.failCli' },
  desktop: { ok: 'claude.settings.doneDesktop', 'unreadable-config': 'claude.settings.failConfig' }
}
const outcomeKeyFor = (target: Target): string => {
  const outcome = props.store.connectOutcome
  if (outcome?.target !== target) return ''
  return OUTCOME_KEYS[target][outcome.outcome] ?? 'claude.settings.notInstalled'
}

const copiedMark = ref('')
async function copy(mark: string, text: string): Promise<void> {
  await props.copyText(text)
  copiedMark.value = mark
}
</script>

<template>
  <h4>{{ $t('claude.settings.connectTitle') }}</h4>
  <div v-if="store.apps" class="app-rows">
    <ClaudeAppRow
      label-key="claude.settings.appCode"
      :state="store.apps.code"
      :is-busy="store.connectingTarget === 'code'"
      :outcome-key="outcomeKeyFor('code')"
      @connect="store.connectApp('code')"
    />
    <ClaudeAppRow
      v-if="store.apps.desktop"
      label-key="claude.settings.appDesktop"
      :state="store.apps.desktop"
      :is-busy="store.connectingTarget === 'desktop'"
      :outcome-key="outcomeKeyFor('desktop')"
      @connect="store.connectApp('desktop')"
    />
  </div>

  <p class="setup-label setup-manual">{{ $t('claude.settings.manualTitle') }}</p>
  <p class="setup-label">{{ $t('claude.settings.claudeCode') }}</p>
  <div class="setup-block">
    <code>{{ setup.cli }}</code>
    <button type="button" class="btn btn-sm" @click="copy('cli', setup.cli)">
      {{ copiedMark === 'cli' ? $t('common.copied') : $t('common.copy') }}
    </button>
  </div>
  <p class="setup-label">{{ $t('claude.settings.claudeDesktop') }}</p>
  <div class="setup-block">
    <pre><code>{{ setup.desktopJson }}</code></pre>
    <button type="button" class="btn btn-sm" @click="copy('json', setup.desktopJson)">
      {{ copiedMark === 'json' ? $t('common.copied') : $t('common.copy') }}
    </button>
  </div>
</template>

<style scoped src="./Styles/SettingsHeading.css"></style>
<style scoped src="./Styles/ClaudeSetup.css"></style>
