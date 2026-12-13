<script setup lang="ts">
import { computed } from 'vue'
import ActionMenu from '../../../Shared/Ui/Menu/ActionMenu.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { t } from '../../../Shared/Ui/Locale/t'
import { useCommands } from '../Command/useCommands'
import { useSnippetStore } from './useSnippetStore'

// The Snippets header's rarer actions, behind ⋯ so the header shows only + (#144).
const store = useSnippetStore()
const { run } = useCommands()

const choices = computed(() => [
  {
    action: 'open',
    label: t('snippetsPanel.openFile'),
    icon: 'folder-open',
    keys: `${MOD}+O`
  },
  { action: 'export', label: t('snippetsPanel.exportAllSnippetsToA'), icon: 'arrow-up' },
  { action: 'import', label: t('snippetsPanel.importSnippetsFromAFile'), icon: 'arrow-down' }
])

const ACTIONS: Readonly<Record<string, () => void>> = {
  open: (): void => {
    run('open-file-as-snippet')
  },
  export: (): void => {
    store.askExport({ all: true })
  },
  import: (): void => {
    store.isImportPending = true
  }
}
</script>

<template>
  <ActionMenu
    :label="$t('snippetsPanel.moreActions')"
    :items="choices"
    trigger-class="btn btn-icon"
    @pick="ACTIONS[$event]?.()"
  />
</template>
