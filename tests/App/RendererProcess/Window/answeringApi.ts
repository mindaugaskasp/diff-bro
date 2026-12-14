import { sharingApi } from '../Sharing/sharingApi'

type WindowApi = Window['api']

const ignore = (): void => undefined
const refuse = (): Promise<{ ok: false; error: string }> =>
  Promise.resolve({ ok: false, error: 'unanswered' })

// The channels that cannot fail, answered as main answers an empty profile.
const EMPTY_PROFILE: Partial<WindowApi> = {
  inboxList: async () => Promise.resolve({ ok: true, value: [] }),
  ...sharingApi()
}

// Main as the whole window reaches it: the channels a test names answer as
// it says, a channel that cannot fail as an empty profile, and any other
// listens to nothing and refuses what it is asked.
export function answeringApi(answers: Partial<WindowApi> = {}): Partial<WindowApi> {
  return new Proxy(
    { ...EMPTY_PROFILE, ...answers },
    {
      get: (target, name, receiver): unknown => {
        if (Reflect.has(target, name)) return Reflect.get(target, name, receiver)
        if (typeof name !== 'string') return undefined
        return name.startsWith('on') ? ignore : refuse
      }
    }
  )
}
