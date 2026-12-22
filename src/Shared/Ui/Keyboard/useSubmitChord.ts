import { isChord } from './rowChords'

// Cmd or Ctrl with Enter submits from any field of a form whose Enter means a
// new line. The chord is kept from the field even while there is nothing to submit.
export function useSubmitChord(form: { submit: () => void; canSubmit: () => boolean }): {
  onKeydown: (pressed: KeyboardEvent) => void
} {
  return {
    onKeydown: (pressed): void => {
      if (!isChord(pressed, 'enter')) return
      pressed.preventDefault()
      if (form.canSubmit()) form.submit()
    }
  }
}
