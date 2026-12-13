<script setup lang="ts">
import { ref } from 'vue'
import { NYAN_CATS } from './nyanCats'

// A rainbow lane for the Nyan theme; the cat loops across it. Cat art: CC0
// freesvg.org, inlined as data URLs.
const shown = ref(Math.floor(Math.random() * NYAN_CATS.length))

// Another flavour each pass, off screen so the swap is unseen, never the
// same twice running. Scoped CSS hashes the keyframe's name, so it is
// matched by its start.
function nextCat(looped: AnimationEvent): void {
  if (!looped.animationName.startsWith('nyan-fly') || NYAN_CATS.length < 2) return
  const others = NYAN_CATS.map((_cat, place) => place).filter((place) => place !== shown.value)
  shown.value = others[Math.floor(Math.random() * others.length)] ?? shown.value
}
</script>

<template>
  <div class="nyan-lane" aria-hidden="true">
    <div class="flyer" @animationiteration="nextCat">
      <div class="trail"></div>
      <img class="nyan-body" :src="NYAN_CATS[shown]" alt="" />
    </div>
  </div>
</template>

<style scoped src="./Styles/NyanLane.css"></style>
