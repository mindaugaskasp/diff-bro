// The one file that knows where the Runner's renderer code lives and what the
// bridge to main looks like. The suites beside it were frozen through the
// conversion; only these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import { type Ref, computed, createApp, ref } from 'vue'
import type { RunnerClient } from '../../../src/Modules/Runner/Contract/RunnerClient'
import { codeForLine as moduleCodeForLine } from '../../../src/Modules/Runner/Domain/Line/codeForLine'
import { foundPrograms as moduleFoundPrograms } from '../../../src/Modules/Runner/Domain/Program/foundPrograms'
import { hasProgramMenu as moduleHasProgramMenu } from '../../../src/Modules/Runner/Domain/Program/hasProgramMenu'
import type { Language } from '../../../src/Modules/Runner/Domain/Language/Language'
import { lineRangeFor as moduleLineRangeFor } from '../../../src/Modules/Runner/Domain/Line/lineRangeFor'
import { runButtonLabel as moduleRunButtonLabel } from '../../../src/Modules/Runner/Domain/Report/runButtonLabel'
import { runDetails as moduleRunDetails } from '../../../src/Modules/Runner/Domain/Report/runDetails'
import { runnableLines as moduleRunnableLines } from '../../../src/Modules/Runner/Domain/Line/runnableLines'
import type { RunState } from '../../../src/Modules/Runner/Domain/Report/RunState'
import { shownVersion as moduleShownVersion } from '../../../src/Modules/Runner/Domain/Program/shownVersion'
import { stopAfterFrom as moduleStopAfterFrom } from '../../../src/Modules/Runner/Domain/Setting/stopAfterFrom'
import { typedPathToUse as moduleTypedPathToUse } from '../../../src/Modules/Runner/Domain/Program/typedPathToUse'
import { createRunnerStore } from '../../../src/Modules/Runner/Renderer/createRunnerStore'
import type {
  RunnerStore as ModuleStore,
  RunnerStoreDefinition
} from '../../../src/Modules/Runner/Renderer/RunnerStore'
import { useProgramField } from '../../../src/Modules/Runner/Renderer/useProgramField'
import { useRunGutter } from '../../../src/Modules/Runner/Renderer/useRunGutter'
import { useSnippetRun } from '../../../src/Modules/Runner/Renderer/useSnippetRun'
import { useStopAfter } from '../../../src/Modules/Runner/Renderer/useStopAfter'
import type { LanguageStatus as ModuleStatus } from '../../../src/Modules/Runner/Domain/Program/LanguageStatus'
import type { GutterEditor } from '../../../src/Modules/Runner/Renderer/GutterEditor'

type Fields = Readonly<Record<string, unknown>>

// ── which lines can run ──────────────────────────────────────────────────────

export interface LineRange {
  readonly firstLine: number
  readonly lastLine: number
}

export function runnableLines(language: string, text: string): number[] {
  return [...moduleRunnableLines(language, text)]
}

export function lineRangeFor(language: string, text: string, line: number): LineRange | null {
  return moduleLineRangeFor(language, text, line)
}

export function codeForLine(
  language: string,
  text: string,
  line: number
): (LineRange & { readonly code: string }) | null {
  return moduleCodeForLine(language, text, line)
}

// ── what main said, in the window's words ────────────────────────────────────

export interface LanguageStatus {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes?: number
  readonly candidates?: readonly { readonly path: string; readonly version: string }[]
}

type Status = Readonly<Record<string, LanguageStatus>>

// The suite's fixtures name only what a case is about; main always sends the rest.
function whole(status: LanguageStatus | null): ModuleStatus | null {
  return status === null ? null : { stopAfterMinutes: 2, candidates: [], ...status }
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
  return moduleRunDetails(run as RunState, elapsedSeconds)
}

export function runButtonLabel(range: LineRange): Detail {
  return moduleRunButtonLabel(range)
}

export function typedPathToUse(draft: string, status: LanguageStatus | null): string | null {
  return moduleTypedPathToUse(draft, whole(status))
}

export function shownVersion(draft: string, status: LanguageStatus | null): string | null {
  return moduleShownVersion(draft, whole(status))
}

export interface FoundProgram {
  readonly index: number
  readonly path: string
  readonly version: string
  readonly isCurrent: boolean
}

export function foundPrograms(status: LanguageStatus | null): FoundProgram[] {
  return moduleFoundPrograms(whole(status))
}

export function hasProgramMenu(status: LanguageStatus | null): boolean {
  return moduleHasProgramMenu(whole(status))
}

export function stopAfterFrom(text: unknown): number | null {
  return moduleStopAfterFrom(text)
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

function choiceReply(outcome: Outcome): Fields {
  if (outcome.kind === 'canceled') return { ok: true, value: { kind: 'canceled' } }
  if (outcome.kind === 'refused') return { ok: false, error: outcome.reason }
  if (outcome.kind === 'started') throw new Error('a change of settings starts nothing')
  const { status, notice, problem } = outcome
  return { ok: true, value: { kind: 'changed', status, notice, problem } }
}

function startReply(outcome: Outcome): Fields {
  if (outcome.kind === 'canceled') return { ok: true, value: { kind: 'canceled' } }
  if (outcome.kind === 'refused') {
    return { ok: false, error: { code: outcome.reason, message: outcome.message } }
  }
  if (outcome.kind === 'status') throw new Error('a run answers with no status')
  const { runId, version = null, stopAfterMinutes } = outcome
  return { ok: true, value: { kind: 'started', runId, version, stopAfterMinutes } }
}

const UNSCRIPTED: Outcome = { kind: 'refused', reason: 'unscripted' }

let useStore: RunnerStoreDefinition | null = null

function clientOver(main: Main): RunnerClient {
  const answering =
    (name: string, replyOf: (outcome: Outcome) => Fields) =>
    async (...given: unknown[]): Promise<Fields> => {
      main.asked.push([name, ...given])
      return replyOf((await main.answers[name]) ?? UNSCRIPTED)
    }
  const choice = (name: string): ((...given: unknown[]) => Promise<Fields>) =>
    answering(name, choiceReply)
  const client: Record<string, (request: Fields) => Promise<Fields>> = {
    runnerStatus: () => Promise.resolve({ ok: true, value: main.status }),
    enableLanguage: ({ language }) => choice('enable')(language),
    browseProgram: ({ language }) => choice('browse')(language),
    chooseProgram: ({ language, index }) => choice('choose')(language, index),
    useProgramPath: ({ language, path }) => choice('usePath')(language, path),
    findPrograms: ({ language }) => choice('findAgain')(language),
    disableLanguage: ({ language }) => choice('disable')(language),
    setStopAfter: ({ language, minutes }) => choice('setStopAfter')(language, minutes),
    startRun: (request) => answering('start', startReply)(request),
    stopRun: ({ runId }) => {
      main.asked.push(['stop', runId])
      return Promise.resolve({ ok: true, value: null })
    }
  }
  return client as unknown as RunnerClient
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
  useStore = createRunnerStore({
    client: clientOver(main),
    reports: {
      onOutput: (listener): void => {
        main.listenings += 1
        listeners.output = listener as unknown as (report: Fields) => void
      },
      onExit: (listener): void => {
        listeners.exit = listener as unknown as (report: Fields) => void
      }
    }
  })
  return main
}

function storeNow(): ModuleStore {
  if (!useStore) throw new Error('install a main first')
  return useStore()
}

// ── the store ────────────────────────────────────────────────────────────────

interface RunRequest {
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

const asLanguage = (language: string): Language => language as Language

// The store over the main installed last.
export function runnerStore(): RunnerStore {
  const store = storeNow()
  return {
    load: () => store.load(),
    enable: (language) => store.enable(asLanguage(language)),
    browse: (language) => store.browse(asLanguage(language)),
    choose: (language, index) => store.choose(asLanguage(language), index),
    usePath: (language, path) => store.usePath(asLanguage(language), path),
    findAgain: (language) => store.findAgain(asLanguage(language)),
    disable: (language) => store.disable(asLanguage(language)),
    setStopAfter: (language, minutes) => store.setStopAfter(asLanguage(language), minutes),
    languageOf: (language) => (store.status as Status | null)?.[language] ?? null,
    errorFor: (language) => store.errorFor(language),
    noticeFor: (language) => store.noticeFor(language),
    isEnabled: (language) => store.isEnabled(language),
    start: (key, request) =>
      store.start(key, { ...request, language: asLanguage(request.language) }),
    stop: (key): void => {
      store.stop(key)
    },
    clear: (key): void => {
      store.clear(key)
    },
    close: (key): void => {
      store.close(key)
    },
    runFor: (key) => store.runFor(key),
    outputText: (key) => store.outputText(key)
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
  const { view, unmount } = inComponent(() =>
    useSnippetRun({
      store: storeNow(),
      copyText: () => Promise.resolve({ ok: true }),
      keepAsSnippet: () => undefined,
      tab: { id: tab.tabId },
      draft: { language: tab.language, content: tab.content, secret: tab.isSecret },
      editing: { id: tab.snippetId },
      editorInstance: () => null,
      lineHeightOf: () => 0,
      ready: ref(false)
    })
  )
  return {
    unmount,
    view: {
      canRun: () => view.canRun.value,
      hasCode: () => view.hasCode.value,
      isRunning: () => view.isRunning.value,
      runnableLines: () => [...view.runnableLines.value],
      lineRangeFor: view.lineRangeFor,
      start: view.start,
      startLine: view.startLine,
      runAgain: view.runAgain,
      stop: view.stop
    }
  }
}

interface Spot extends LineRange {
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
  return inComponent(() =>
    useRunGutter({
      editorInstance: given.editor as () => GutterEditor | null,
      lineHeightOf: (editor) => Number(editor.getOption(0)),
      ready: given.ready,
      runnableLines: given.runnableLines,
      lineRangeFor: given.lineRangeFor,
      startLine: given.startLine
    })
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
  const { view, unmount } = inComponent(() =>
    useProgramField({
      store: storeNow(),
      language: language as Language,
      status: computed(() => whole(status.value))
    })
  )
  return {
    unmount,
    view: {
      draft: view.draft,
      version: () => view.version.value,
      programs: () => view.programs.value,
      hasMenu: () => view.hasMenu.value,
      canFindAgain: () => view.canFindAgain.value,
      submit: view.submit,
      choose: view.choose,
      findAgain: view.findAgain,
      browse: view.browse
    }
  }
}

// Commits what was typed into the minutes field; answers what the field shows after.
export function committedMinutes(language: string, status: LanguageStatus, typed: string): string {
  const { view, unmount } = inComponent(() =>
    useStopAfter({
      store: storeNow(),
      language: language as Language,
      status: ref(whole(status))
    })
  )
  const input = Object.assign(document.createElement('input'), { ['value']: typed })
  view.commit({ target: input } as unknown as Event)
  unmount()
  return input.value
}
