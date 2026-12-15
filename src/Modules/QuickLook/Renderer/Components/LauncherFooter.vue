<script setup lang="ts">
import { computed } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'

// The keys of the launcher, with what Enter does on the selected row
// as a key of the catalogue, or null for none.
const props = defineProps<{ enterKey: string | null; isMac: boolean }>()

const ENTER = '↵'
const chord = (key: string): string => (props.isMac ? `⌘${key}` : `Ctrl+${key}`)

const hints = computed(() => [
  { keys: ['↑', '↓'], label: t('quickLookFooter.navigate') },
  ...(props.enterKey === null ? [] : [{ keys: [ENTER], label: t(props.enterKey) }]),
  { keys: [chord('C')], label: t('quickLookFooter.copy') },
  { keys: [chord(ENTER)], label: t('quickLookFooter.openInApp') },
  { keys: [chord('N')], label: t('quickLookFooter.new') },
  { keys: [t('quickLookConvert.esc')], label: t('quickLookFooter.close') }
])
</script>

<template>
  <footer class="ql-foot band">
    <span v-for="hint in hints" :key="hint.label" class="ql-foot-hint">
      <kbd v-for="key in hint.keys" :key="key" class="ql-kbd">{{ key }}</kbd>
      {{ hint.label }}
    </span>
  </footer>
</template>

<style scoped src="../Styles/LauncherFooter.css"></style>
