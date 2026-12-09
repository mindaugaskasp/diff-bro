<script setup>
import { computed } from 'vue'
import { isMac } from '../keys'
import { t } from '../i18n'

const props = defineProps({
  /** Catalogue key for what Enter does on the selected row, or '' with none. */
  enterKey: { type: String, default: '' }
})

const chord = (key) => (isMac ? `⌘${key}` : `Ctrl+${key}`)
const ENTER = '↵'

const hints = computed(() => [
  { keys: ['↑', '↓'], label: t('quickLookFooter.navigate') },
  ...(props.enterKey ? [{ keys: [ENTER], label: t(props.enterKey) }] : []),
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

<style scoped src="./styles/QuickLookFooter.css"></style>
