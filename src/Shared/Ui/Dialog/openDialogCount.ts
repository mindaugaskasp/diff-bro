import { ref } from 'vue'

// How many dialogs are on screen. The shell counts itself in and out, so
// whoever must stand back while a dialog is open can ask without knowing which.
export const OPEN_DIALOG_COUNT = ref(0)
