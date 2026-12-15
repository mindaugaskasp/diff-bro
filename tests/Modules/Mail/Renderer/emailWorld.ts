import { type Pinia, createPinia } from 'pinia'
import type { MailClient } from '../../../../src/Modules/Mail/Contract/MailClient'
import { createEmailStore } from '../../../../src/Modules/Mail/Renderer/createEmailStore'
import type { EmailStore } from '../../../../src/Modules/Mail/Renderer/EmailStore'

type Request = Parameters<MailClient['mailHandoff']>[0]
type Answer = Awaited<ReturnType<MailClient['mailHandoff']>>

export interface EmailWorld {
  readonly pinia: Pinia
  readonly store: EmailStore
  readonly requests: Request[]
  readonly notices: string[]
  readonly kept: unknown[]
  // Settles every hand-off asked for so far with this answer.
  readonly answerAll: (answer: Answer) => void
}

// The email store over a main that holds each hand-off until told how it went.
export function openEmailWorld(restored: unknown = null): EmailWorld {
  const requests: Request[] = []
  const notices: string[] = []
  const kept: unknown[] = []
  const waiting: ((answer: Answer) => void)[] = []
  const pinia = createPinia()
  const store = createEmailStore({
    persistence: {
      restore: () => restored,
      persist: (_name, state): void => void kept.push(state)
    },
    showNotice: (text): void => void notices.push(text),
    mailHandoff: (request) => {
      requests.push(request)
      return new Promise((resolve) => void waiting.push(resolve))
    }
  })(pinia)
  const answerAll = (answer: Answer): void => {
    for (const settle of waiting.splice(0)) settle(answer)
  }
  return { pinia, store, requests, notices, kept, answerAll }
}
