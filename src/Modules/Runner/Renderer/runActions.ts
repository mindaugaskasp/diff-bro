import type { RunnerClient } from '../Contract/RunnerClient'
import type { RunState } from '../Domain/Report/RunState'
import type { RunActions, Self, StartReply } from './RunnerStore'
import type { StartRequest } from './StartRequest'

type Starting = Pick<RunActions, 'start' | 'bindStartReply'>
type Ending = Pick<RunActions, 'stop' | 'clear' | 'close' | 'drop' | 'endUnstarted'>
type Started = Extract<Extract<StartReply, { ok: true }>['value'], { kind: 'started' }>

const REFUSED: StartReply = { ok: false, error: { code: 'not-enabled' } }

async function replyTo(asking: Promise<StartReply>): Promise<StartReply> {
  try {
    return await asking
  } catch {
    return REFUSED
  }
}

function pendingRun(request: StartRequest): RunState {
  const { language, line = null, firstLine = null, lastLine = null } = request
  return {
    runId: null,
    state: 'running',
    language,
    blocks: [],
    version: null,
    stopAfterMinutes: null,
    line,
    firstLine,
    lastLine
  }
}

// What a started run keeps of main's answer.
function heldOf({ runId, version, stopAfterMinutes }: Started): Partial<RunState> {
  return { runId, version, stopAfterMinutes }
}

function startedOf(reply: StartReply): Started | null {
  return reply.ok && reply.value.kind === 'started' ? reply.value : null
}

function startActions(client: RunnerClient): Starting & ThisType<Self> {
  return {
    async start(key, request): Promise<void> {
      this.listen()
      this.stop(key)
      this.runs[key] = pendingRun(request)
      const pending = this.runs[key]
      const { language, code, snippetId = null } = request
      const reply = await replyTo(client.startRun({ key, language, code, snippetId }))
      this.bindStartReply(key, pending, reply)
    },
    // Main answers after its first-run dialog: a Stop or a close may already have come.
    bindStartReply(key, pending, reply): void {
      const isStillShown = this.runs[key] === pending
      const started = startedOf(reply)
      const isUnwanted = !isStillShown || pending.hasStopAsked === true
      if (started && isUnwanted) void client.stopRun({ runId: started.runId })
      if (!isStillShown) return
      if (started) Object.assign(pending, heldOf(started))
      else this.endUnstarted(key, pending, reply)
    }
  }
}

function endActions(client: RunnerClient): Ending & ThisType<Self> {
  return {
    stop(key): void {
      const run = this.runs[key]
      if (run?.state !== 'running') return
      if (run.runId === null) run.hasStopAsked = true
      else void client.stopRun({ runId: run.runId })
    },
    clear(key): void {
      const run = this.runs[key]
      if (run) run.blocks = []
    },
    close(key): void {
      this.stop(key)
      this.drop(key)
    },
    // Why main would not run a command shows as a run that failed; a cancel or
    // any other refusal shows nothing.
    endUnstarted(key, pending, reply): void {
      const message = reply.ok ? undefined : reply.error.message
      if (message === undefined) this.drop(key)
      else Object.assign(pending, { state: 'failed', blocks: [{ stream: 'err', text: message }] })
    },
    drop(key): void {
      this.runs = Object.fromEntries(Object.entries(this.runs).filter(([tab]) => tab !== key))
    }
  }
}

// One run per tab, from Run until its pane is closed.
export function runActions(client: RunnerClient): Starting & Ending & ThisType<Self> {
  return { ...startActions(client), ...endActions(client) }
}
