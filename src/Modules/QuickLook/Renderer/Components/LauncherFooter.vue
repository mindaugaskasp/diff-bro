<script setup lang="ts">
import { computed } from 'vue'
import type { FooterKey, FooterLine } from '../../Domain/FooterLine'
import { t } from '../../../../Shared/Ui/Locale/t'

// When narrow the crumb gives way first, and the first key never does.
const props = defineProps<{
  line: FooterLine
  isMac: boolean
  languageName: (lang: string) => string
}>()

const MOD = computed(() => (props.isMac ? '⌘' : 'Ctrl+'))
const KEYS: Readonly<Record<FooterKey, (mod: string) => string>> = {
  enter: () => '↵',
  modC: (mod) => `${mod}C`,
  modEnter: (mod) => `${mod}↵`,
  modS: (mod) => `${mod}S`
}

const crumb = computed(() => {
  const said = props.line.crumb
  if (said === null) return ''
  return t(said.key, {
    lang: props.languageName(said.lang ?? ''),
    group: said.groupKey ? t(said.groupKey) : '',
    name: said.name ?? ''
  })
})
const hints = computed(() =>
  props.line.hints.map((hint) => ({ key: KEYS[hint.key](MOD.value), label: t(hint.labelKey) }))
)
</script>

<template>
  <footer class="ql-foot band">
    <slot name="lead">
      <span class="ql-foot-crumb" role="status">{{ crumb }}</span>
    </slot>
    <span class="ql-foot-hints">
      <span v-for="hint in hints" :key="hint.label" class="ql-foot-hint">
        <kbd class="ql-kbd">{{ hint.key }}</kbd>
        {{ hint.label }}
      </span>
    </span>
  </footer>
</template>

<style scoped src="../Styles/LauncherFooter.css"></style>
