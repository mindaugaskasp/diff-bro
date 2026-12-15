<script setup lang="ts">
import { computed } from 'vue'
import { acceleratorLabel } from '../../../../Shared/Kernel/acceleratorLabel'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { shortcutGroups } from '../../Domain/Shortcut/shortcutGroups'
import type { SettingsStore } from '../SettingsStore'

// Help ▸ Keyboard Shortcuts: every shortcut the app advertises, by group.
const props = defineProps<{ store: SettingsStore; mod: string; isMac: boolean }>()
defineEmits<{ close: [] }>()

// The binding of the quick look-up is the reader's own, so it joins the
// View group as it stands now.
const groups = computed(() =>
  shortcutGroups(props.mod).map((group) =>
    group.id === 'view'
      ? {
          ...group,
          items: [
            ...group.items,
            {
              keys: acceleratorLabel(props.store.quickLookShortcut, props.isMac),
              labelKey: 'shortcuts.quickLookAppWide'
            }
          ]
        }
      : group
  )
)
</script>

<template>
  <DialogShell width="500px" :title="$t('shortcutsDialog.title')" @close="$emit('close')">
    <i18n-t keypath="keyboardShortcutsDialog.shortcutsForPlatform" tag="p" class="dialog-note">
      <template #platform>
        <strong>{{
          isMac
            ? $t('keyboardShortcutsDialog.platformMac')
            : $t('keyboardShortcutsDialog.platformOther')
        }}</strong>
      </template>
    </i18n-t>
    <div class="groups">
      <section v-for="group in groups" :key="group.id" class="group">
        <h4>{{ $t(group.labelKey) }}</h4>
        <ul>
          <!-- Keyed by label: the reader's own binding may land on one already listed. -->
          <li v-for="shortcut in group.items" :key="shortcut.labelKey">
            <span class="label">{{ $t(shortcut.labelKey) }}</span>
            <kbd>{{ shortcut.keys }}</kbd>
          </li>
        </ul>
      </section>
    </div>
  </DialogShell>
</template>

<style scoped src="../Styles/KeyboardShortcutsDialog.css"></style>
