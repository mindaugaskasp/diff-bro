<script setup>
// Registers Diff Bro as git's difftool and mergetool. The checkbox IS the
// registration — unticking it removes the launcher and the git config again.
import { onMounted, ref } from 'vue'
import SettingToggle from '../../../Shared/Ui/SettingToggle.vue'
import { t } from '../../../Shared/Ui/t'

const status = ref(null)
const busy = ref(false)
const error = ref('')

// Main answers a code for the refusals it can name; anything else is the
// system's own message.
const SAID = {
  'git-missing': 'gitToolSettings.gitMissing',
  occupied: 'gitToolSettings.occupied',
  'git-refused': 'gitToolSettings.gitRefused'
}
const saidFor = (code) => (SAID[code] ? t(SAID[code]) : code || t('gitToolSettings.configFailed'))

const refresh = async () => (status.value = (await window.api.gitToolStatus({})).value ?? null)
onMounted(refresh)

async function toggle(on) {
  busy.value = true
  error.value = ''
  const res = on ? await window.api.registerGitTool({}) : await window.api.unregisterGitTool({})
  if (!res.ok && res.error !== 'cancelled') error.value = saidFor(res.error)
  await refresh()
  busy.value = false
}
</script>

<template>
  <section>
    <h4>{{ $t('gitToolSettings.git') }}</h4>
    <i18n-t keypath="gitToolSettings.intro" tag="p" class="dialog-note">
      <template #difftool><code>git difftool</code></template>
      <template #mergetool><code>git mergetool</code></template>
    </i18n-t>

    <SettingToggle
      v-if="status?.isAvailable"
      :is-checked="!!status?.isRegistered"
      :is-disabled="busy"
      @change="toggle"
    >
      {{ $t('gitToolSettings.openGitComparisonsInDiff') }}
    </SettingToggle>
    <p v-else-if="status" class="hint">{{ $t('gitToolSettings.notOnPath') }}</p>

    <p v-if="status?.isRegistered" class="hint">
      {{ $t('gitToolSettings.aMergeOpensItsTwo') }}
    </p>
    <p v-if="error" class="hint">{{ error }}</p>
  </section>
</template>

<style scoped src="../../../Modules/Settings/Renderer/Styles/SettingsDialog.css"></style>
