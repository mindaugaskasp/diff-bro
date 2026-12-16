<script setup lang="ts">
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import type { GitTool } from '../GitTool'
import { useGitToolSwitch } from '../useGitToolSwitch'

const props = defineProps<{ tool: GitTool }>()
const { status, isBusy, error, toggle } = useGitToolSwitch(props.tool)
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
      :is-checked="status.isRegistered"
      :is-disabled="isBusy"
      @change="toggle"
    >
      {{ $t('gitToolSettings.openGitComparisonsInDiff') }}
    </SettingToggle>
    <p v-else-if="status" class="setting-note">{{ $t('gitToolSettings.notOnPath') }}</p>

    <p v-if="status?.isRegistered" class="setting-note">
      {{ $t('gitToolSettings.aMergeOpensItsTwo') }}
    </p>
    <p v-if="error" class="setting-note">{{ error }}</p>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
