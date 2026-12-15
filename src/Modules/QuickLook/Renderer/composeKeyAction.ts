import { isStepBack } from '../../../Shared/Ui/Keyboard/isStepBack'

// Swallowed: the save chord, kept from the page while there is nothing to save.
export type ComposeKeyAction = 'dismiss' | 'back' | 'open' | 'save' | 'swallowed' | 'none'

interface ComposeKeyRules {
  readonly canStepBack: boolean
  readonly canSave: boolean
}

const isChord = (pressed: KeyboardEvent): boolean =>
  (pressed.metaKey || pressed.ctrlKey) && !pressed.altKey

function chordAction(pressed: KeyboardEvent, canSave: boolean): ComposeKeyAction {
  if (pressed.key === 'Enter') return 'open'
  if (pressed.key.toLowerCase() !== 's') return 'none'
  return canSave ? 'save' : 'swallowed'
}

// What a key does on the compose sheet.
export function composeKeyAction(pressed: KeyboardEvent, rules: ComposeKeyRules): ComposeKeyAction {
  if (pressed.key === 'Escape') return 'dismiss'
  if (rules.canStepBack && isStepBack(pressed)) return 'back'
  return isChord(pressed) ? chordAction(pressed, rules.canSave) : 'none'
}
