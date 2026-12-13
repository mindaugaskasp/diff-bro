import type { Language } from '../../Domain/Language/Language'

// Questions asked in main, of the user, in a native dialog over the window the
// request came from. Code in the window can neither skip nor answer them.
export interface Asking {
  isFirstRunConfirmed(caller: unknown): Promise<boolean>
  isEnableConfirmed(caller: unknown, language: Language): Promise<boolean>
  // Shows the path before anything runs, --version included.
  isTypedPathConfirmed(
    caller: unknown,
    typed: { language: Language; path: string }
  ): Promise<boolean>
  // Main's own file picker; null for a cancel.
  pickedProgram(caller: unknown, language: Language): Promise<string | null>
}
