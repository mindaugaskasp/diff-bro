import type { SnippetRunOptions } from './SnippetRunOptions'
import type { Starts } from './Starts'
import type { RunGutter } from './useRunGutter'
import type { ComputedRef } from 'vue'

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
