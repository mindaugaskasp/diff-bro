<script setup>
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import LogSettings from './LogSettings.vue'
import GitToolSettings from './GitToolSettings.vue'
import SettingsNav from './SettingsNav.vue'
import StorageSettings from './StorageSettings.vue'
import { CliSettings } from '../../../Modules/Cli/renderer'
import { shimClient } from '../../../App/Renderer/shimClient'
import { EmailSettings } from '../../../Modules/Mail/renderer'
import { useEmailStore } from '../../../App/Renderer/useEmailStore'
import { ClaudeSettings } from '../../../App/Renderer/claudeViews'
import { NetworkSettings } from '../../../App/Renderer/lanViews'
import { LanguagesSettings } from '../../../Modules/Runner/renderer'
import { useRunnerStore } from '../../../App/Renderer/useRunnerStore'
import ToursSettings from '../../../App/Renderer/OnboardingToursSettings.vue'
import { useOnboardingStore } from '../../../App/Renderer/useOnboardingStore'
import { useUiStore } from '../../../App/Renderer/useUiStore'
import { useSettingsDraft } from '../../../App/Renderer/useSettingsDraft'
import { useSettingsNav } from '../../../App/Renderer/useSettingsNav'
import {
  DesktopSettings,
  EditorTextSetting,
  SettingsAppearance,
  SettingsBehaviour,
  SettingsLimits,
  SettingsUnsavedDialog,
  ShortcutCapture
} from '../../../Modules/Settings/renderer'
import { zoomLabel } from '../../../Modules/Comparison/renderer'
import { loginItem, shortcutDesk } from '../../../App/Renderer/settingsDesks'
import { useEditorFontStore } from '../../../App/Renderer/useEditorFontStore'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { MOD } from '../../../Shared/Ui/mod'

const ui = useUiStore()
const settings = useSettingsStore()
const fonts = useEditorFontStore()
const tour = useOnboardingStore()
const { groups, nav, showPage, toggleGroup } = useSettingsNav()
const draft = useSettingsDraft({ close: () => (ui.showSettingsDialog = false) })
</script>

<template>
  <DialogShell
    width="870px"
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
            :zoom="ui.diffZoom"
            :zoom-label="zoomLabel(ui.diffZoom)"
            :mod="MOD"
            @zoom="ui.zoomDiff($event)"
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
        </section>

        <DesktopSettings v-else-if="nav.page === 'desktop'" :store="settings" :login="loginItem" />

        <LanguagesSettings v-else-if="nav.page === 'languages'" :store="useRunnerStore()" />

        <ClaudeSettings v-else-if="nav.page === 'claude'" />

        <NetworkSettings v-else-if="nav.page === 'network'" />

        <template v-else-if="nav.page === 'cli'">
          <CliSettings :client="shimClient" />
          <GitToolSettings />
        </template>

        <EmailSettings v-else-if="nav.page === 'email'" :store="useEmailStore()" />

        <StorageSettings v-else-if="nav.page === 'storage'" />

        <LogSettings v-else-if="nav.page === 'logs'" />

        <SettingsLimits v-else :store="settings" />
      </div>
    </div>

    <template #actions>
      <button class="btn btn-ghost" @click="draft.requestClose()">
        {{ $t('common.close') }}
      </button>
      <button class="btn btn-primary" :disabled="!draft.isDirty.value" @click="draft.save()">
        {{ $t('settingsDialog.save') }}
      </button>
    </template>
    <SettingsUnsavedDialog v-if="draft.asking.value" @answer="draft.answer" />
  </DialogShell>
</template>

<style scoped src="../../../Modules/Settings/Renderer/Styles/SettingsDialog.css"></style>
