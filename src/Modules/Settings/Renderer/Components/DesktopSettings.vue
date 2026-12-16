<script setup lang="ts">
import { onMounted, ref } from 'vue'
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import type { LoginItem } from '../LoginItem'
import type { SettingsStore } from '../SettingsStore'

// How the window behaves on Windows. Starting at sign-in is asked for
// and never assumed: it changes the machine.
const props = defineProps<{ store: SettingsStore; login: LoginItem }>()

const isAtLogin = ref(false)
onMounted(async () => {
  isAtLogin.value = await props.login.isOn()
})
async function setAtLogin(isOn: boolean): Promise<void> {
  await props.login.turn(isOn)
  isAtLogin.value = await props.login.isOn()
}
</script>

<template>
  <section>
    <h4>{{ $t('settingsDialog.desktop') }}</h4>
    <SettingToggle :is-checked="store.closeToTray" @change="store.setCloseToTray">
      {{ $t('settingsDialog.keepRunningInTheTray') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('settingsDialog.keepRunningHint') }}</p>
    <SettingToggle :is-checked="isAtLogin" @change="setAtLogin">
      {{ $t('settingsDialog.startWhenISignIn') }}
    </SettingToggle>
    <p class="setting-note">{{ $t('settingsDialog.startWhenISignInHint') }}</p>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
