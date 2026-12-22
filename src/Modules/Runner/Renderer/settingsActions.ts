import type { RunnerClient } from '../Contract/RunnerClient'
import type { ChoiceReply, Self, SettingsActions } from './RunnerStore'
import type { RunnerState } from './RunnerState'

type Changed = Extract<Extract<ChoiceReply, { ok: true }>['value'], { kind: 'changed' }>
type Message = RunnerState['settingsMessage']

const REFUSED: ChoiceReply = { ok: false, error: 'bad-request' }

// A request main refuses for its shape is an answer here, never a rejection.
async function replyTo(asking: Promise<ChoiceReply>): Promise<ChoiceReply> {
  try {
    return await asking
  } catch {
    return REFUSED
  }
}

function changedOf(reply: ChoiceReply): Changed | null {
  return reply.ok && reply.value.kind === 'changed' ? reply.value : null
}

function problemOf(reply: ChoiceReply): string | null {
  if (!reply.ok) return reply.error
  return changedOf(reply)?.problem ?? null
}

// A cancel is the user's answer: it leaves no message behind.
function messageOf(language: string, reply: ChoiceReply): Message {
  const error = problemOf(reply)
  const notice = changedOf(reply)?.notice ?? null
  return error === null && notice === null ? null : { language, error, notice }
}

type Readers = Pick<SettingsActions, 'errorFor' | 'noticeFor' | 'isEnabled' | 'applyReply'>

function readers(): Readers & ThisType<Self> {
  return {
    applyReply(language, reply): void {
      const changed = changedOf(reply)
      if (changed) this.status = changed.status
      this.settingsMessage = messageOf(language, reply)
    },
    errorFor(language): string | null {
      return this.settingsMessage?.language === language ? this.settingsMessage.error : null
    },
    noticeFor(language): string | null {
      return this.settingsMessage?.language === language ? this.settingsMessage.notice : null
    },
    isEnabled(language): boolean {
      const status: Readonly<Record<string, { isEnabled: boolean } | undefined>> = this.status ?? {}
      return status[language]?.isEnabled === true
    }
  }
}

// Every change is asked of main, and the window shows what main answers.
export function settingsActions(client: RunnerClient): SettingsActions & ThisType<Self> {
  return {
    ...readers(),
    async load(): Promise<void> {
      const reply = await client.runnerStatus({})
      if (reply.ok) this.status = reply.value
    },
    async enable(language): Promise<void> {
      this.applyReply(language, await replyTo(client.enableLanguage({ language })))
    },
    async browse(language): Promise<void> {
      this.applyReply(language, await replyTo(client.browseProgram({ language })))
    },
    async choose(language, index): Promise<void> {
      this.applyReply(language, await replyTo(client.chooseProgram({ language, index })))
    },
    async usePath(language, path): Promise<void> {
      this.applyReply(language, await replyTo(client.useProgramPath({ language, path })))
    },
    async findAgain(language): Promise<void> {
      this.applyReply(language, await replyTo(client.findPrograms({ language })))
    },
    async disable(language): Promise<void> {
      this.applyReply(language, await replyTo(client.disableLanguage({ language })))
    },
    async setStopAfter(language, minutes): Promise<void> {
      this.applyReply(language, await replyTo(client.setStopAfter({ language, minutes })))
    }
  }
}
