// The one file that knows where the Runner's renderer code lives and what the
// bridge to main looks like. The suites beside it are frozen through the
// conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { type Ref, createApp, ref } from 'vue'
import * as legacyField from '../../../src/renderer/src/features/runner/programField.js'
import * as legacyDetails from '../../../src/renderer/src/features/runner/runDetails.js'
import { useRunnerStore } from '../../../src/renderer/src/features/runner/runnerStore.js'
import * as legacyRange from '../../../src/renderer/src/features/runner/runRange.js'
import {
  useProgramField,
  useStopAfter
} from '../../../src/renderer/src/features/runner/useProgramField.js'
import { useRunGutter } from '../../../src/renderer/src/features/runner/useRunGutter.js'
import { useSnippetRun } from '../../../src/renderer/src/features/runner/useSnippetRun.js'

vi.mock('monaco-editor', () => ({ editor: { ['EditorOption']: { lineHeight: 'lineHeight' } } }))

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── which lines can run ──────────────────────────────────────────────────────

export interface LineRange {
  readonly firstLine: number
  readonly lastLine: number
}

export function runnableLines(language: string, text: string): number[] {
  return [...(ask(legacyRange.runnableLines, language, text) as Set<number>)]
}

export function lineRangeFor(language: string, text: string, line: number): LineRange | null {
  return ask(legacyRange.lineRangeFor, language, text, line) as LineRange | null
}

export function codeForLine(
  language: string,
  text: string,
  line: number
): (LineRange & { readonly code: string }) | null {
  return ask(legacyRange.codeForLine, language, text, line) as (LineRange & { code: string }) | null
}

// ── what main said, in the window's words ────────────────────────────────────

export interface LanguageStatus {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes?: number
  readonly candidates?: readonly { readonly path: string; readonly version: string }[]
}

export type Status = Readonly<Record<string, LanguageStatus>>

function legacyLanguage(status: LanguageStatus | null): Fields | null {
  if (status === null) return null
  const { isEnabled, ...others } = status
  return { ...others, enabled: isEnabled }
}

function legacyStatus(status: Status): Fields {
  return Object.fromEntries(
    Object.entries(status).map(([language, kept]) => [language, legacyLanguage(kept)])
  )
}

function languageOf(kept: unknown): LanguageStatus | null {
  if (typeof kept !== 'object' || kept === null) return null
  const { enabled, ...others } = kept as Fields
  return { ...others, isEnabled: enabled === true } as LanguageStatus
}

// A message's catalogue key and what it is filled with.
export interface Detail {
  readonly key: string
  readonly params?: Fields
}

export interface RunView {
  readonly state: string
  readonly runId?: string | null
  readonly version?: string | null
  readonly stopAfterMinutes?: number | null
  readonly line?: number | null
  readonly firstLine?: number | null
  readonly lastLine?: number | null
  readonly blocks?: readonly { readonly stream: string; readonly text: string }[]
  readonly reason?: string
  readonly code?: number | null
  readonly ms?: number
}

export function runDetails(run: RunView, elapsedSeconds?: number): Detail[] {
  return ask(
    legacyDetails.runDetails,
    run,
    elapsedSeconds === undefined ? undefined : { elapsedSeconds }
  ) as Detail[]
}

export function runButtonLabel(range: LineRange): Detail {
  return ask(legacyDetails.runButtonLabel, range) as Detail
}

export function typedPathToUse(draft: string, status: LanguageStatus | null): string | null {
  return ask(legacyField.typedPathToUse, draft, legacyLanguage(status)) as string | null
}

export function shownVersion(draft: string, status: LanguageStatus | null): string | null {
  return ask(legacyField.shownVersion, draft, legacyLanguage(status)) as string | null
}

export interface FoundProgram {
  readonly index: number
  readonly path: string
  readonly version: string
  readonly isCurrent: boolean
}

export function foundPrograms(status: LanguageStatus | null): FoundProgram[] {
  return ask(legacyField.foundPrograms, legacyLanguage(status)) as FoundProgram[]
}

export function hasProgramMenu(status: LanguageStatus | null): boolean {
  return ask(legacyField.hasProgramMenu, legacyLanguage(status)) as boolean
}

export function stopAfterFrom(text: unknown): number | null {
  return ask(legacyField.stopAfterFrom, text) as number | null
}

// ── main, as the suite scripts it ────────────────────────────────────────────

export type Outcome =
  | { readonly kind: 'refused'; readonly reason: string; readonly message?: string }
  | { readonly kind: 'canceled' }
  | {
      readonly kind: 'status'
      readonly status: Status
      readonly notice?: string
      readonly problem?: string
    }
  | {
      readonly kind: 'started'
      readonly runId: string
      readonly version?: string | null
      readonly stopAfterMinutes?: number
    }

export interface Main {
  // What the window sees on load.
  status: Status
  // What main answers next, per question; a refusal of everything until set.
  readonly answers: Record<string, Outcome | Promise<Outcome>>
  // Every question asked of main, in order.
  readonly asked: unknown[][]
  readonly sendOutput: (report: Fields) => void
  readonly sendExit: (report: Fields) => void
  // How often the window started listening for a run's reports.
  listenings: number
}

function legacyReply(outcome: Outcome): Fields {
  if (outcome.kind === 'canceled') return { canceled: true }
  if (outcome.kind === 'refused') return { error: outcome.reason, message: outcome.message }
  if (outcome.kind === 'started') {
    const { runId, version, stopAfterMinutes } = outcome
    return { runId, version, stopAfterMinutes }
  }
  return {
    ok: true,
    status: legacyStatus(outcome.status),
    notice: outcome.notice,
    error: outcome.problem
  }
}

// Installs a main process that answers as the suite scripts it, and a fresh store.
export function installMain(): Main {
  setActivePinia(createPinia())
  const listeners: { output?: (report: Fields) => void; exit?: (report: Fields) => void } = {}
  const main: Main = {
    status: {},
    answers: {},
    asked: [],
    listenings: 0,
    sendOutput: (report) => listeners.output?.(report),
    sendExit: (report) => listeners.exit?.(report)
  }
  const answering =
    (name: string) =>
    async (...given: unknown[]): Promise<Fields> => {
      main.asked.push([name, ...given])
      return legacyReply((await main.answers[name]) ?? { kind: 'refused', reason: 'unscripted' })
    }
  Object.assign(window, {
    api: {
      ['runStatus']: () => Promise.resolve(legacyStatus(main.status)),
      ['runEnable']: answering('enable'),
      ['runChange']: answering('browse'),
      ['runChoose']: answering('choose'),
      ['runUsePath']: answering('usePath'),
      ['runFindAgain']: answering('findAgain'),
      ['runDisable']: answering('disable'),
      ['runSetStopAfter']: answering('setStopAfter'),
      ['runStart']: answering('start'),
      ['runStop']: (runId: unknown): void => {
        main.asked.push(['stop', runId])
      },
      ['onRunOutput']: (listener: (report: Fields) => void): void => {
        main.listenings += 1
        listeners.output = listener
      },
      ['onRunExit']: (listener: (report: Fields) => void): void => {
        listeners.exit = listener
      }
    }
  })
  return main
}

// ── the store ────────────────────────────────────────────────────────────────

export interface RunRequest {
  readonly language: string
  readonly code: string
  readonly snippetId?: string | null
  readonly line?: number | null
  readonly firstLine?: number | null
  readonly lastLine?: number | null
}

export interface RunnerStore {
  readonly load: () => Promise<void>
  readonly enable: (language: string) => Promise<void>
  readonly browse: (language: string) => Promise<void>
  readonly choose: (language: string, index: number) => Promise<void>
  readonly usePath: (language: string, path: string) => Promise<void>
  readonly findAgain: (language: string) => Promise<void>
  readonly disable: (language: string) => Promise<void>
  readonly setStopAfter: (language: string, minutes: number) => Promise<void>
  readonly languageOf: (language: string) => LanguageStatus | null
  readonly errorFor: (language: string) => string | null
  readonly noticeFor: (language: string) => string | null
  readonly isEnabled: (language: string) => boolean
  readonly start: (key: string, request: RunRequest) => Promise<void>
  readonly stop: (key: string) => void
  readonly clear: (key: string) => void
  readonly close: (key: string) => void
  readonly runFor: (key: string) => RunView | null
  readonly outputText: (key: string) => string
}

// The store over the main installed last.
export function runnerStore(): RunnerStore {
  const store = (useRunnerStore as unknown as () => Record<string, unknown>)()
  const act =
    (name: string) =>
    (...given: unknown[]): Promise<void> =>
      ask(store[name], ...given) as Promise<void>
  const status = (): Fields => (store['status'] ?? {}) as Fields
  return {
    load: act('load'),
    enable: act('enable'),
    browse: act('change'),
    choose: act('choose'),
    usePath: act('usePath'),
    findAgain: act('findAgain'),
    disable: act('disable'),
    setStopAfter: act('setStopAfter'),
    languageOf: (language) => languageOf(status()[language]),
    errorFor: (language) => ask(store['errorFor'], language) as string | null,
    noticeFor: (language) => ask(store['noticeFor'], language) as string | null,
    isEnabled: (language) => ask(store['isEnabled'], language) as boolean,
    start: act('start'),
    stop: (key) => void ask(store['stop'], key),
    clear: (key) => void ask(store['clear'], key),
    close: (key) => void ask(store['close'], key),
    runFor: (key) => ask(store['runFor'], key) as RunView | null,
    outputText: (key) => ask(store['outputText'], key) as string
  }
}

// ── inside a component ───────────────────────────────────────────────────────

export interface Mounted<TView> {
  readonly view: TView
  readonly unmount: () => void
}

function inComponent<TView>(setup: () => TView): Mounted<TView> {
  let view: TView | undefined
  const app = createApp({
    setup() {
      view = setup()
      return (): null => null
    }
  })
  app.mount(document.createElement('div'))
  return {
    view: view as TView,
    unmount: (): void => {
      app.unmount()
    }
  }
}

export interface SnippetTab {
  readonly tabId: string
  readonly language: Ref<string>
  readonly content: Ref<string>
  readonly isSecret: Ref<boolean>
  readonly snippetId: string | null
}

export interface SnippetRun {
  readonly canRun: () => boolean
  readonly hasCode: () => boolean
  readonly isRunning: () => boolean
  readonly runnableLines: () => number[]
  readonly lineRangeFor: (line: number) => LineRange | null
  readonly start: () => void
  readonly startLine: (line: number) => void
  readonly runAgain: () => void
  readonly stop: () => void
}

// One snippet tab's run controls, mounted as the tab mounts them.
export function snippetRun(tab: SnippetTab): Mounted<SnippetRun> {
  const { view, unmount } = inComponent(
    () =>
      ask(useSnippetRun, {
        tab: { id: tab.tabId },
        draft: { language: tab.language, content: tab.content, secret: tab.isSecret },
        editing: { id: tab.snippetId },
        editorInstance: () => null,
        ready: ref(false)
      }) as Record<string, unknown>
  )
  const shown = (name: string): unknown => (view[name] as Ref<unknown>).value
  return {
    unmount,
    view: {
      canRun: () => shown('canRun') as boolean,
      hasCode: () => shown('hasCode') as boolean,
      isRunning: () => shown('isRunning') as boolean,
      runnableLines: () => [...(shown('runnableLines') as Set<number>)],
      lineRangeFor: (line) => ask(view['lineRangeFor'], line) as LineRange | null,
      start: () => void ask(view['start']),
      startLine: (line) => void ask(view['startLine'], line),
      runAgain: () => void ask(view['runAgain']),
      stop: () => void ask(view['stop'])
    }
  }
}

export interface Spot extends LineRange {
  readonly line: number
  readonly top: number
  readonly left: number
  readonly width: number
  readonly height: number
}

export interface RunGutter {
  readonly spot: Ref<Spot | null>
  readonly enter: () => void
  readonly leave: () => void
  readonly press: () => void
}

// The play button over a line number. The editor is Monaco's, by what is asked of it.
export function runGutter(given: {
  readonly editor: () => unknown
  readonly ready: Ref<boolean>
  readonly runnableLines: Ref<Set<number>>
  readonly lineRangeFor: (line: number) => LineRange | null
  readonly startLine: (line: number) => void
}): Mounted<RunGutter> {
  return inComponent(
    () =>
      ask(useRunGutter, {
        editorInstance: given.editor,
        ready: given.ready,
        runnableLines: given.runnableLines,
        lineRangeFor: given.lineRangeFor,
        startLine: given.startLine
      }) as RunGutter
  )
}

export interface ProgramField {
  readonly draft: Ref<string>
  readonly version: () => string | null
  readonly programs: () => FoundProgram[]
  readonly hasMenu: () => boolean
  readonly canFindAgain: () => boolean
  readonly submit: () => void
  readonly choose: (index: number) => void
  readonly findAgain: () => void
  readonly browse: () => void
}

// The field a language's program is typed, picked or browsed into.
export function programField(
  language: string,
  status: Ref<LanguageStatus | null>
): Mounted<ProgramField> {
  const legacy = ref(legacyLanguage(status.value))
  const { view, unmount } = inComponent(
    () => ask(useProgramField, language, legacy) as Record<string, unknown>
  )
  const shown = (name: string): unknown => {
    legacy.value = legacyLanguage(status.value)
    return (view[name] as Ref<unknown>).value
  }
  return {
    unmount,
    view: {
      draft: view['draft'] as Ref<string>,
      version: () => shown('version') as string | null,
      programs: () => shown('programs') as FoundProgram[],
      hasMenu: () => shown('hasMenu') as boolean,
      canFindAgain: () => shown('canFindAgain') as boolean,
      submit: () => void ask(view['submit']),
      choose: (index) => void ask(view['choose'], index),
      findAgain: () => void ask(view['findAgain']),
      browse: () => void ask(view['browse'])
    }
  }
}

// Commits what was typed into the minutes field; answers what the field shows after.
export function committedMinutes(language: string, status: LanguageStatus, typed: string): string {
  const { view, unmount } = inComponent(
    () => ask(useStopAfter, language, ref(legacyLanguage(status))) as Record<string, unknown>
  )
  const input = Object.assign(document.createElement('input'), { ['value']: typed })
  ask(view['commit'], { target: input })
  unmount()
  return input.value
}
