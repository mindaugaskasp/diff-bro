import type { Setup } from '../Domain/Setup'

type Translate = (key: string, named?: Readonly<Record<string, string>>) => string

// Electron's own question, over the window a request came from.
export interface NativeQuestion {
  // Answers with the index of the button pressed.
  choice(caller: unknown, question: Readonly<Record<string, unknown>>): Promise<number>
}

export type Target = 'code' | 'desktop'

const CONNECT = 0
const CANCEL = 1

// Both ways of connecting put something outside the app, so the user is asked
// in main first. For Claude Code the exact command is shown before it runs.
export function connectQuestion(native: NativeQuestion, translate: Translate) {
  return async (caller: unknown, target: Target, setup: Setup): Promise<boolean> => {
    const isCode = target === 'code'
    const pressed = await native.choice(caller, {
      type: 'question',
      buttons: [translate('dialog.connect'), translate('common.cancel')],
      defaultId: CONNECT,
      cancelId: CANCEL,
      message: translate(isCode ? 'dialog.connectClaudeCode' : 'dialog.connectClaudeDesktop'),
      detail: isCode ? setup.cli : translate('dialog.connectClaudeDesktopDetail')
    })
    return pressed === CONNECT
  }
}
