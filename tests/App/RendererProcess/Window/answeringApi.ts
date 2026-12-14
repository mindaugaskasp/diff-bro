type WindowApi = Window['api']

const ignore = (): void => undefined
const refuse = (): Promise<{ ok: false; error: string }> =>
  Promise.resolve({ ok: false, error: 'unanswered' })

// Main as the whole window reaches it: the channels a test names answer as
// it says; any other listens to nothing and refuses what it is asked.
export function answeringApi(answers: Partial<WindowApi> = {}): Partial<WindowApi> {
  return new Proxy(answers, {
    get: (target, name, receiver): unknown => {
      if (Reflect.has(target, name)) return Reflect.get(target, name, receiver)
      if (typeof name !== 'string') return undefined
      return name.startsWith('on') ? ignore : refuse
    }
  })
}
