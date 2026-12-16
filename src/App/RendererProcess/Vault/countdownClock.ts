import { ref } from 'vue'

// The moment the countdown chips read, apart from the vault's own clock so
// that a chip turning over recomputes no list.
export const countdownClock = ref(Date.now())
