import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXPLICIT_LANGUAGES } from '../../../src/Modules/Snippets/renderer'
import { MONACO_RECORD, fakeMonaco, resetMonacoRecord } from './fakeMonaco'
import { type WorkerName, setUpMonaco, workerClassOf } from './monacoSubject'

vi.mock('monaco-editor', () => fakeMonaco)

const KNOWN = ['plaintext', 'json', 'python', 'sql']

beforeEach(() => {
  resetMonacoRecord(KNOWN)
})
afterEach(() => {
  Reflect.deleteProperty(self, 'MonacoEnvironment')
})

describe('the languages a window adds', () => {
  it('registers Mermaid, Jira and curl, which Monaco does not ship', async () => {
    await setUpMonaco()
    expect(MONACO_RECORD.registered).toEqual(['mermaid', 'jira', 'curl'])
  })

  it('reads curl with the shell grammar and its configuration', async () => {
    await setUpMonaco()
    expect(MONACO_RECORD.grammars.get('curl')).toEqual({ stub: 'grammar' })
    expect(MONACO_RECORD.configurations.get('curl')).toEqual({ stub: 'configuration' })
  })

  it('loads the rules of every language a snippet can be set to, now, and lets the model go', async () => {
    await setUpMonaco()
    const known = new Set([...KNOWN, 'mermaid', 'jira', 'curl'])
    const warmed = EXPLICIT_LANGUAGES.filter((id) => known.has(id))
    expect(warmed.length).toBeGreaterThan(2)
    expect(MONACO_RECORD.models).toEqual(warmed)
    expect(MONACO_RECORD.disposed).toEqual(warmed)
  })
})

describe('the keys a window takes back from Monaco', () => {
  it('unbinds its command palette and the merge view’s conflict keys', async () => {
    await setUpMonaco()
    const keys = fakeMonaco.KeyCode
    const mods = fakeMonaco.KeyMod
    expect(MONACO_RECORD.keyRules).toEqual([
      { keybinding: keys.F1, command: null },
      { keybinding: mods.CtrlCmd | mods.Shift | keys.KeyP, command: null },
      { keybinding: keys.F7, command: null },
      { keybinding: mods.Shift | keys.F7, command: null }
    ])
  })

  it('survives a Monaco that cannot take key rules', async () => {
    const { editor } = fakeMonaco
    const rules = editor.addKeybindingRules
    Reflect.deleteProperty(editor, 'addKeybindingRules')
    try {
      await expect(setUpMonaco()).resolves.toBeDefined()
    } finally {
      Reflect.set(editor, 'addKeybindingRules', rules)
    }
  })
})

describe('HTML', () => {
  it('builds no document symbols, and keeps every other feature', async () => {
    await setUpMonaco()
    expect(MONACO_RECORD.htmlModes).toEqual([
      { completionItems: true, hovers: true, documentSymbols: false }
    ])
  })
})

describe('the workers', () => {
  it('hands each language family its own worker, and the editor’s to the rest', async () => {
    const environment = await setUpMonaco()
    const families: [WorkerName, string[]][] = [
      ['json', ['json']],
      ['css', ['css', 'scss', 'less']],
      ['html', ['html', 'handlebars', 'razor']],
      ['ts', ['typescript', 'javascript']],
      ['editor', ['editorWorkerService', 'yaml', '']]
    ]
    for (const [name, labels] of families) {
      const worker = await workerClassOf(name)
      for (const label of labels)
        expect(environment.getWorker(undefined, label), label).toBeInstanceOf(worker)
    }
  })

  it('hands each family a worker of its own kind', async () => {
    const environment = await setUpMonaco()
    const kinds = ['json', 'css', 'html', 'typescript', 'yaml'].map(
      (label) => environment.getWorker(undefined, label).constructor
    )
    expect(new Set(kinds).size).toBe(5)
  })
})
