import type { Input } from 'electron'

const FRESH_MS = 2000

const pressedAt = new WeakMap<object, number>()

interface InputSource {
  on(event: 'before-input-event', listener: (event: unknown, input: Input) => void): unknown
}

const isPasteChord = (input: Input): boolean =>
  input.type === 'keyDown' &&
  (input.control || input.meta) &&
  !input.alt &&
  input.key.toLowerCase() === 'v'

// The person's own paste key press, as main sees it arrive from the OS before
// the page does: a page can ask for the clipboard's files, but cannot make one up.
export const PASTE_GESTURES = {
  watch: (contents: InputSource): void => {
    contents.on('before-input-event', (_event, input) => {
      if (isPasteChord(input)) pressedAt.set(contents, Date.now())
    })
  },
  // Spent once asked, and only fresh for a moment.
  hasFreshPaste: (sender: unknown): boolean => {
    if (typeof sender !== 'object' || sender === null) return false
    const pressed = pressedAt.get(sender)
    pressedAt.delete(sender)
    return pressed !== undefined && Date.now() - pressed <= FRESH_MS
  }
}
