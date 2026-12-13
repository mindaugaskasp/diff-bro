<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { Tip } from '../../Domain/Tip/Tip'

defineProps<{ tip: Tip; keys: readonly string[] }>()
const placeholderOf = (token: string): string => `{{${token}}}`
const HASH = '#'
</script>

<template>
  <i18n-t :keypath="tip.bodyKey" tag="p" class="tip-body">
    <template #hash
      ><kbd class="ql-kbd">{{ HASH }}</kbd></template
    >
    <template #colour>
      <strong>{{ $t('rowColor.menuLabel') }}</strong>
    </template>
    <template v-for="token in tip.tokens ?? []" #[token] :key="token">
      <kbd class="ql-kbd tip-token">{{ placeholderOf(token) }}</kbd>
    </template>
    <template #keys>
      <span class="tip-keys">
        <kbd v-for="key in keys" :key="key" class="ql-kbd">{{ key }}</kbd>
      </span>
    </template>
    <template #more>
      <AppIcon
        name="more-horizontal"
        class="tip-more"
        :title="$t('snippetEditorActions.moreActions')"
      />
    </template>
    <template #repair>
      <strong>{{ $t('snippetEditorActions.repair') }}</strong>
    </template>
  </i18n-t>
</template>

<style scoped src="../Styles/TipCopy.css"></style>
