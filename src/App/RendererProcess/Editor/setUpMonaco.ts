import { registerMermaidLanguage } from '../../../Modules/Comparison/renderer'
import { EXPLICIT_LANGUAGES } from '../../../Modules/Snippets/renderer'
import { registerJiraLanguage } from '../../../Modules/TextTools/renderer'
import type { KeyRule, MonacoSetupApi } from './MonacoSetupApi'
import { workerFor } from './workerFor'
import type { MonacoWorkers } from './MonacoWorkers'

interface ShellGrammar {
  readonly conf: object
  readonly language: object
}

// Mermaid, Jira wiki markup and curl have no grammar of Monaco's own.
function registerLanguages(monaco: MonacoSetupApi, shell: ShellGrammar): void {
  registerMermaidLanguage(monaco)
  registerJiraLanguage(monaco)
  monaco.languages.register({ id: 'curl' })
  monaco.languages.setMonarchTokensProvider('curl', shell.language)
  monaco.languages.setLanguageConfiguration('curl', shell.conf)
}

// A language's rules, indent-on-Enter among them, load on its first model, and
// the keystroke that reveals a snippet's language comes just before Enter.
function warmLanguages(monaco: MonacoSetupApi): void {
  const known = new Set(monaco.languages.getLanguages().map((language) => language.id))
  for (const id of EXPLICIT_LANGUAGES.filter((language) => known.has(language)))
    monaco.editor.createModel('', id).dispose()
}

// The command palette exposes internal editor commands; F7 is the merge view's,
// which Monaco would otherwise swallow once the caret is in the result pane.
const takenKeys = (monaco: MonacoSetupApi): KeyRule[] => {
  const keys = monaco.KeyCode
  const mods = monaco.KeyMod
  return [keys.F1, mods.CtrlCmd | mods.Shift | keys.KeyP, keys.F7, mods.Shift | keys.F7].map(
    (keybinding) => ({ keybinding, command: null })
  )
}

interface Setup {
  readonly shell: ShellGrammar
  readonly workers: MonacoWorkers
}

export function setUpMonaco(monaco: MonacoSetupApi, { shell, workers }: Setup): void {
  registerLanguages(monaco, shell)
  warmLanguages(monaco)
  monaco.editor.addKeybindingRules?.(takenKeys(monaco))
  // HTML symbols recurse without a depth guard, and an unclosed tag overflows
  // the stack; nothing here reads symbols. The call replaces, so the rest is carried.
  const { htmlDefaults } = monaco.html
  htmlDefaults.setModeConfiguration({ ...htmlDefaults.modeConfiguration, documentSymbols: false })
  self.MonacoEnvironment = {
    ['getWorker']: (_workerId: string, label: string): Worker => workerFor(workers, label)
  }
}
