<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { SECRET_MASK } from '../../Domain/Secret/secretMask'

// What stands in for a secret snippet's contents wherever they would be
// drawn. The hover card and the launcher want it compact; the editor fills
// its pane.
withDefaults(defineProps<{ isCompact?: boolean }>(), { isCompact: false })
</script>

<template>
  <div class="secret-mask" :class="{ compact: isCompact }">
    <span class="sm-dots">{{ SECRET_MASK }}</span>
    <span class="sm-note"><AppIcon name="lock" />{{ $t('snippetRow.secretNotice') }}</span>
  </div>
</template>

<style scoped src="./Styles/SnippetSecretMask.css"></style>
