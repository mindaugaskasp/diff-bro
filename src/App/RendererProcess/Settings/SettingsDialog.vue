<script setup lang="ts">
import { CliSettings } from '../../../Modules/Cli/renderer'
import { zoomLabel } from '../../../Modules/Comparison/renderer'
import { EmailSettings } from '../../../Modules/Mail/renderer'
import { LanguagesSettings } from '../../../Modules/Runner/renderer'
import {
  DesktopSettings,
  EditorTextSetting,
  GitToolSettings,
  LogSettings,
  SettingsAppearance,
  SettingsBehaviour,
  SettingsLimits,
  SettingsNav,
  SettingsUnsavedDialog,
  ShortcutCapture,
  StorageSettings
} from '../../../Modules/Settings/renderer'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { backupShelf } from '../Backup/backupShelf'
import { ClaudeSettings } from '../Claude/claudeViews'
import { gitTool } from '../Merge/gitTool'
import { NetworkSettings } from '../LAN/lanViews'
import { logFolder } from '../ErrorLog/logFolder'
import ToursSettings from '../Onboarding/OnboardingToursSettings.vue'
import { loginItem, shortcutDesk } from './settingsDesks'
import { shimClient } from '../Cli/shimClient'
import { storageFolder } from '../Vault/storageFolder'
import { useEditorFontStore } from './useEditorFontStore'
import { useEmailStore } from '../Mail/useEmailStore'
import { useOnboardingStore } from '../Onboarding/useOnboardingStore'
import { useRunnerStore } from '../Runner/useRunnerStore'
import { useSettingsDraft } from './useSettingsDraft'
import { useSettingsNav } from './useSettingsNav'
import { useSettingsStore } from './useSettingsStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useUiStore } from '../Window/useUiStore'

const shell = useUiStore()
const settings = useSettingsStore()
const fonts = useEditorFontStore()
const tour = useOnboardingStore()
const tabs = useTabsStore()
const { groups, nav, showPage, toggleGroup } = useSettingsNav()
const draft = useSettingsDraft({
  close: () => {
    shell.showSettingsDialog = false
  }
})
const { isDirty, asking } = draft
</script>

<template>
  <DialogShell
    size="huge"
    tour="settings"
    :should-close-on-escape="false"
    :title="$t('settingsDialog.settings')"
    @close="draft.requestClose()"
  >
    <div class="settings-body">
      <SettingsNav
        :groups="groups"
        :page="nav.page"
        :open="nav.open"
        data-tour="settings-nav"
        @page="showPage"
        @group="toggleGroup"
      />

      <div class="settings-pane">
        <SettingsAppearance v-if="nav.page === 'appearance'" :store="settings">
          <EditorTextSetting
            :fonts="fonts"
            :zoom="shell.diffZoom"
            :zoom-label="zoomLabel(shell.diffZoom)"
            :mod="MOD"
            @zoom="shell.zoomDiff($event)"
          />
        </SettingsAppearance>

        <SettingsBehaviour v-else-if="nav.page === 'behaviour'" :store="settings" />

        <ToursSettings
          v-else-if="nav.page === 'tours'"
          @take="(id) => draft.requestClose(() => tour.take(id))"
        />

        <section v-else-if="nav.page === 'shortcuts'">
          <h4>{{ $t('settingsDialog.quickLookUp') }}</h4>
          <p class="dialog-note">
            {{ $t('settingsDialog.aFloatingSearchThatFinds') }}
          </p>
          <ShortcutCapture :store="settings" :desk="shortcutDesk" />
          <SettingToggle
            :is-checked="settings.quickLookCompact"
            @change="settings.setQuickLookCompact"
          >
            {{ $t('settingsDialog.startCompact') }}
          </SettingToggle>
        </section>

        <DesktopSettings v-else-if="nav.page === 'desktop'" :store="settings" :login="loginItem" />

        <LanguagesSettings v-else-if="nav.page === 'languages'" :store="useRunnerStore()" />

        <ClaudeSettings v-else-if="nav.page === 'claude'" />

        <NetworkSettings v-else-if="nav.page === 'network'" />

        <template v-else-if="nav.page === 'cli'">
          <CliSettings :client="shimClient" />
          <GitToolSettings :tool="gitTool" />
        </template>

        <EmailSettings v-else-if="nav.page === 'email'" :store="useEmailStore()" />

        <StorageSettings
          v-else-if="nav.page === 'storage'"
          :store="settings"
          :folder="storageFolder"
          :shelf="backupShelf"
          @keep-session="tabs.setRestoreSession"
        />

        <LogSettings v-else-if="nav.page === 'logs'" :folder="logFolder" />

        <SettingsLimits v-else :store="settings" />
      </div>
    </div>

    <template #actions>
      <button class="btn btn-ghost" @click="draft.requestClose()">
        {{ $t('common.close') }}
      </button>
      <button class="btn btn-primary" :disabled="!isDirty" @click="draft.save()">
        {{ $t('settingsDialog.save') }}
      </button>
    </template>
    <SettingsUnsavedDialog v-if="asking" @answer="draft.answer" />
  </DialogShell>
</template>

<style scoped src="../../../Modules/Settings/Renderer/Styles/SettingsDialog.css"></style>
