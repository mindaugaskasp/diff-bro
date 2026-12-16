<script setup lang="ts">
// A search that found nothing, with the way back. A tag filter says its own words instead.
defineEmits<{ clear: [] }>()
</script>

<template>
  <p class="no-matches">
    {{ $t('sidebarSearch.noMatches') }}
    <button type="button" class="btn btn-sm" @click="$emit('clear')">
      {{ $t('sidebarSearch.clearSearch') }}
    </button>
  </p>
</template>

<style scoped src="./Styles/SidebarNoMatches.css"></style>
