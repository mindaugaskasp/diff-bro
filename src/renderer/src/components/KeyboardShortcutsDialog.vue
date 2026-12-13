<script setup>
// Help → Keyboard Shortcuts: the grouped list (labels from utils/shortcuts.js).
import { computed } from 'vue'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { shortcutGroups } from '../../../Modules/Settings/renderer'
import { acceleratorLabel } from '../../../Shared/Kernel/acceleratorLabel'
import { MOD, isMac } from '../keys'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import { useUiStore } from '../stores/uiStore'

const ui = useUiStore()
const settings = useSettingsStore()
const platform = isMac ? 'macOS' : 'this system'

// The quick look-up binding is user-configurable (Settings → Shortcuts), so it's
// appended to the View group live rather than hard-coded in the groups.
const groups = computed(() =>
  shortcutGroups(MOD).map((g) =>
    g.id === 'view'
      ? {
          ...g,
          items: [
            ...g.items,
            {
              keys: acceleratorLabel(settings.quickLookShortcut, isMac),
              labelKey: 'shortcuts.quickLookAppWide'
            }
          ]
        }
      : g
  )
)

function close() {
  ui.showShortcutsDialog = false
}
</script>

<template>
  <DialogShell width="500px" :title="$t('shortcutsDialog.title')" @close="close">
    <p class="dialog-note">
      {{ $t('keyboardShortcutsDialog.shortcutsFor') }} <strong>{{ platform }}</strong
      >.
    </p>
    <div class="groups">
      <section v-for="g in groups" :key="g.id" class="group">
        <h4>{{ $t(g.labelKey) }}</h4>
        <ul>
          <!-- Keyed by label: the quick look-up binding is user-chosen and may
               land on a combination already listed. -->
          <li v-for="s in g.items" :key="s.labelKey">
            <span class="label">{{ $t(s.labelKey) }}</span>
            <kbd>{{ s.keys }}</kbd>
          </li>
        </ul>
      </section>
    </div>
  </DialogShell>
</template>

<style scoped src="./styles/KeyboardShortcutsDialog.css"></style>
