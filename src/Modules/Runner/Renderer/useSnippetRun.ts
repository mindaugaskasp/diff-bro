import { type ComputedRef, type Ref, computed, onBeforeUnmount, onMounted } from 'vue'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import { codeForLine } from '../Domain/Line/codeForLine'
import { isRunnableLanguage } from '../Domain/Language/isRunnableLanguage'
import type { LineRange } from '../Domain/Line/LineRange'
import { lineRangeFor } from '../Domain/Line/lineRangeFor'
import { runnableLines } from '../Domain/Line/runnableLines'
import type { GutterEditor } from './gutterSpot'
import type { RunnerStore, StartRequest } from './RunnerStore'
import { type RunGutter, useRunGutter } from './useRunGutter'

export interface SnippetRunOptions {
  readonly store: RunnerStore
  readonly copyText: CopyText
  // Keeps a run's output as a new snippet.
  readonly keepAsSnippet: (text: string) => void
  readonly tab: { readonly id: string }
  // What is on screen, saved or not.
  readonly draft: {
    readonly language: Ref<string>
    readonly content: Ref<string>
    readonly secret: Ref<unknown>
  }
  readonly editing: { readonly id?: string | null }
  readonly editorInstance: () => GutterEditor | null
  readonly lineHeightOf: (editor: GutterEditor) => number
  readonly ready: Ref<boolean>
}

interface Starts {
  readonly lineRangeFor: (line: number) => LineRange | null
  readonly start: () => void
  readonly startLine: (line: number) => void
  // The way it ran last: whole, or up to the same line.
  readonly runAgain: () => void
}

// One snippet tab's hold on running.
export interface SnippetRun
  extends Starts, Pick<SnippetRunOptions, 'store' | 'copyText' | 'keepAsSnippet'> {
  readonly canRun: ComputedRef<boolean>
  readonly isSecret: ComputedRef<boolean>
  readonly hasCode: ComputedRef<boolean>
  readonly isRunning: ComputedRef<boolean>
  readonly runnableLines: ComputedRef<ReadonlySet<number>>
  readonly stop: () => void
  readonly gutter: RunGutter
}

type Origin = Pick<StartRequest, 'line' | 'firstLine' | 'lastLine'>

function starts({ store, tab, draft, editing }: SnippetRunOptions): Starts {
  const launch = (code: string, origin: Origin = {}): void => {
    const language = draft.language.value
    if (!isRunnableLanguage(language)) return
    void store.start(tab.id, { language, code, snippetId: editing.id ?? null, ...origin })
  }
  const start = (): void => {
    launch(draft.content.value)
  }
  const startLine = (line: number): void => {
    const run = codeForLine(draft.language.value, draft.content.value, line)
    if (run) launch(run.code, { line, firstLine: run.firstLine, lastLine: run.lastLine })
  }
  return {
    lineRangeFor: (line) => lineRangeFor(draft.language.value, draft.content.value, line),
    start,
    startLine,
    runAgain: (): void => {
      const line = store.runFor(tab.id)?.line
      if (line) startLine(line)
      else start()
    }
  }
}

// Asks main what is enabled when the tab opens, and ends its run when it goes.
function followTab(store: RunnerStore, tabId: string): void {
  onMounted(() => {
    if (!store.status) void store.load()
  })
  onBeforeUnmount(() => {
    store.close(tabId)
  })
}

export function useSnippetRun(options: SnippetRunOptions): SnippetRun {
  const { store, tab, draft, copyText, keepAsSnippet } = options
  const { editorInstance, lineHeightOf, ready } = options
  followTab(store, tab.id)
  const run = starts(options)
  const canRun = computed(() => store.isEnabled(draft.language.value))
  const isSecret = computed(() => Boolean(draft.secret.value))
  // A secret's promise is that its contents land nowhere readable.
  const lines = computed<ReadonlySet<number>>(() =>
    canRun.value && !isSecret.value
      ? runnableLines(draft.language.value, draft.content.value)
      : new Set()
  )
  return {
    ...run,
    store,
    copyText,
    keepAsSnippet,
    canRun,
    isSecret,
    hasCode: computed(() => draft.content.value.trim() !== ''),
    isRunning: computed(() => store.runFor(tab.id)?.state === 'running'),
    runnableLines: lines,
    stop: (): void => {
      store.stop(tab.id)
    },
    gutter: useRunGutter({ editorInstance, lineHeightOf, ready, runnableLines: lines, ...run })
  }
}
