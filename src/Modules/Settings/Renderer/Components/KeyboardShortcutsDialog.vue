<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { acceleratorLabel } from '../../../../Shared/Kernel/acceleratorLabel'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import { vFocus } from '../../../../Shared/Ui/Focus/vFocus'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { ListedShortcut } from '../../Domain/Shortcut/matchingShortcutGroups'
import { shortcutGroups } from '../../Domain/Shortcut/shortcutGroups'
import type { SettingsStore } from '../SettingsStore'
import { useHeldHeight } from '../useHeldHeight'
import { useShortcutFilter } from '../useShortcutFilter'

type Shortcut = Omit<ListedShortcut, 'label'>

// Help ▸ Keyboard Shortcuts: every shortcut the app advertises, by group.
const props = defineProps<{ store: SettingsStore; mod: string; isMac: boolean }>()
const emit = defineEmits<{ close: [] }>()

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
const listedShortcut = (shortcut: Shortcut): ListedShortcut => ({
  ...shortcut,
  label: t(shortcut.labelKey)
})
const listed = computed(() =>
  groups.value.map((group) => ({ ...group, items: group.items.map(listedShortcut) }))
)
const { query, shown, onEscape } = useShortcutFilter(
  () => listed.value,
  () => {
    emit('close')
  }
)
const heldStyle = useHeldHeight(useTemplateRef<HTMLElement>('held'))
</script>

<template>
  <DialogShell
    size="large"
    :title="$t('shortcutsDialog.title')"
    :should-close-on-escape="false"
    @close="emit('close')"
    @escape="onEscape"
  >
    <span class="field-search">
      <AppIcon name="search" />
      <input
        v-model="query"
        v-focus
        type="search"
        spellcheck="false"
        :placeholder="$t('keyboardShortcutsDialog.filter')"
        :aria-label="$t('keyboardShortcutsDialog.filter')"
      />
    </span>
    <div ref="held" :style="heldStyle">
      <p v-if="!shown.length" class="no-matches">{{ $t('keyboardShortcutsDialog.noMatches') }}</p>
      <div v-else class="groups">
        <section v-for="group in shown" :key="group.id" class="group">
          <h4>{{ $t(group.labelKey) }}</h4>
          <ul>
            <!-- Keyed by label: the reader's own binding may land on one already listed. -->
            <li v-for="shortcut in group.items" :key="shortcut.labelKey">
              <span class="label">{{ shortcut.label }}</span>
              <kbd>{{ shortcut.keys }}</kbd>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </DialogShell>
</template>

<style scoped src="../Styles/KeyboardShortcutsDialog.css"></style>
