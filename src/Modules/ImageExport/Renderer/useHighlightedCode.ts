import { type Ref, type ShallowRef, ref, shallowRef, watchEffect } from 'vue'
import { tokenizedLines } from './tokenizedLines'
import type { Tokenizer } from './Tokenizer'
import { warmLanguage } from './warmLanguage'
import type { CodeSpan } from '../Domain/CodeSpan'

// Warming only starts the load: the editor takes a grammar in later and
// says nothing when it lands, so the first reading of a cold language
// comes back with no types. It is read again, a little later each time.
const RETRY_MS = [0, 30, 90, 200, 400]

export interface HighlightedCode {
  readonly lines: ShallowRef<CodeSpan[][]>
  // For a reader that looks once, such as a picture: the grammar has
  // landed, or never will.
  readonly isSettled: Ref<boolean>
}

const hasGrammar = (language: string): boolean => language !== '' && language !== 'plaintext'

// The lines of a text, coloured, and kept so as the text, the language
// and the grammar change.
export function useHighlightedCode(
  ...[text, language, tokenizer]: [() => string, () => string, Tokenizer]
): HighlightedCode {
  const lines = shallowRef<CodeSpan[][]>([])
  const isSettled = ref(false)
  watchEffect((onCleanup) => {
    const [body, asked] = [text(), language()]
    let timer: ReturnType<typeof setTimeout> | undefined
    isSettled.value = false
    onCleanup(() => {
      clearTimeout(timer)
    })
    if (hasGrammar(asked)) warmLanguage(tokenizer, asked)
    const paint = (attempt: number): void => {
      const painted = tokenizedLines(hasGrammar(asked) ? tokenizer : null, body, asked)
      lines.value = painted.lines
      const wait = painted.isTyped || !hasGrammar(asked) ? undefined : RETRY_MS[attempt]
      if (wait === undefined) isSettled.value = true
      else timer = setTimeout(paint, wait, attempt + 1)
    }
    paint(0)
  })
  return { lines, isSettled }
}
