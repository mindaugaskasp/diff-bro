import { afterEach } from 'vitest'

interface ApiCall {
  readonly channel: string
  readonly given: readonly unknown[]
}

// Never: an answer may name the shape it is handed, and main's are many.
type Answer = (...given: never[]) => unknown
type Channel = (...given: unknown[]) => unknown
type Named = [target: object, channel: string | symbol]

export interface RecordingApi {
  readonly calls: ApiCall[]
  readonly callsTo: (channel: string) => readonly (readonly unknown[])[]
}

const NOTHING = (): Promise<{ ok: false; error: string }> =>
  Promise.resolve({ ok: false, error: 'unanswered' })

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

// Stands in for window.api: every channel records what it was given and answers
// from `answers`, or refuses.
export function recordingApi(answers: Readonly<Record<string, Answer>> = {}): RecordingApi {
  const calls: ApiCall[] = []
  const channelOf = (channel: string): Channel => {
    const answer = Object.hasOwn(answers, channel) ? answers[channel] : undefined
    return (...given: unknown[]): unknown => {
      calls.push({ channel, given })
      const answered: unknown = Reflect.apply(answer ?? NOTHING, undefined, given)
      return answered
    }
  }
  const api = new Proxy(
    {},
    {
      get: (...[, channel]: Named): Channel | undefined =>
        typeof channel === 'string' ? channelOf(channel) : undefined,
      // Every channel is there, so the legacy vault bridge passes them through.
      ['has']: (...[, channel]: Named): boolean => typeof channel === 'string'
    }
  )
  Reflect.set(window, 'api', api)
  return {
    calls,
    callsTo: (channel) => calls.filter((call) => call.channel === channel).map((call) => call.given)
  }
}
