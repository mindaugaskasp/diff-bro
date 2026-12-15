<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { HomeTile } from './HomeTile'
import { useHomeActions } from './useHomeActions'

defineProps<{ tile: HomeTile }>()

const { deleteItem } = useHomeActions()
</script>

<template>
  <button
    type="button"
    class="row-btn delete home-delete"
    :aria-label="$t('homePanel.deleteItem', { name: tile.name })"
    :data-tip="$t('homePanel.delete')"
    @click.stop="deleteItem(tile)"
  >
    <AppIcon name="trash" />
  </button>
</template>
