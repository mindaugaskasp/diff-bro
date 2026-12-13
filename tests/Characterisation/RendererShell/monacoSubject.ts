// The one file that knows where the window's Monaco setup lives: the Mermaid
// grammar it registers, and the setup an entry runs once. The suites beside it
// are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'
import { MONACO_RECORD } from './fakeMonaco'
import {
  type MermaidMonaco,
  registerMermaidLanguage as ownMermaid
} from '../../../src/Modules/Comparison/Renderer/Diagram/registerMermaidLanguage'

type Rule = readonly [RegExp, ...unknown[]]

export interface MermaidGrammar {
  readonly tokenizer: Record<string, Rule[]>
  readonly keywords: unknown
}

// A grammar the fake Monaco was handed, read by its states.
export function registeredGrammar(id: string): MermaidGrammar {
  const registered = MONACO_RECORD.grammars.get(id)
  if (typeof registered !== 'object' || registered === null) throw new Error('no grammar')
  return {
    tokenizer: Reflect.get(registered, 'tokenizer') as Record<string, Rule[]>,
    keywords: Reflect.get(registered, 'keywords')
  }
}

export const registerMermaidLanguage = (monaco: object): void => {
  ownMermaid(monaco as MermaidMonaco)
}

export interface MonacoEnvironment {
  readonly getWorker: (workerId: unknown, label: string) => object
}

const WORKERS = {
  editor: 'monaco-editor/editor/editor.worker?worker',
  json: 'monaco-editor/language/json/json.worker?worker',
  css: 'monaco-editor/language/css/css.worker?worker',
  html: 'monaco-editor/language/html/html.worker?worker',
  ts: 'monaco-editor/language/typescript/ts.worker?worker'
} as const

export type WorkerName = keyof typeof WORKERS

// The worker class the window's setup was handed under each name.
export async function workerClassOf(name: WorkerName): Promise<new () => object> {
  const specifier: string = WORKERS[name]
  const loaded = (await import(specifier)) as { default: new () => object }
  return loaded.default
}

// A fresh window's Monaco setup, run once: the environment it leaves behind.
export async function setUpMonaco(): Promise<MonacoEnvironment> {
  vi.resetModules()
  await import('../../../src/App/RendererProcess/Editor/monacoSetup')
  return Reflect.get(self, 'MonacoEnvironment') as MonacoEnvironment
}
