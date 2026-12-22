import { exitState } from '../Domain/Report/exitState'
import type { RunState } from '../Domain/Report/RunState'
import type { RunReports } from './RunReports'
import type { RunActions, Self } from './RunnerStore'
import type { ExitReport } from './ExitReport'

type Reports = Pick<RunActions, 'listen' | 'appendOutput' | 'markExited' | 'runFor' | 'outputText'>

// A run still waiting for main has no id yet, and its output can arrive first.
// A report from a run that was replaced names another id, and is dropped.
function liveRun(self: Self, key: string, runId: string): RunState | null {
  const run = self.runs[key]
  return run && (run.runId === null || run.runId === runId) ? run : null
}

// How a run ended, as its pane shows it.
function endedOf(report: ExitReport): Readonly<Record<string, unknown>> {
  const { reason, code } = report
  return { state: exitState(reason, code), reason, code, ms: report.ms }
}

function readers(): Pick<Reports, 'runFor' | 'outputText'> & ThisType<Self> {
  return {
    runFor(key): RunState | null {
      return this.runs[key] ?? null
    },
    outputText(key): string {
      return (this.runs[key]?.blocks ?? []).map((block) => block.text).join('')
    }
  }
}

// What main reports while a run goes on, kept per tab.
export function reportActions(reports: RunReports): Reports & ThisType<Self> {
  return {
    ...readers(),
    listen(): void {
      if (this.isListening) return
      this.isListening = true
      reports.onOutput((report) => {
        this.appendOutput(report)
      })
      reports.onExit((report) => {
        this.markExited(report)
      })
    },
    appendOutput({ key, runId, stream, text }): void {
      const run = liveRun(this, key, runId)
      if (!run) return
      const last = run.blocks.at(-1)
      if (last?.stream === stream) last.text += text
      else run.blocks.push({ stream, text })
    },
    markExited(report): void {
      const run = liveRun(this, report.key, report.runId)
      if (run) Object.assign(run, endedOf(report))
    }
  }
}
