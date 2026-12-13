type Step = readonly [string, () => unknown]
type OnError = (name: string, error: unknown) => void

const catchOf = (held: unknown): unknown =>
  typeof held === 'object' && held !== null ? Reflect.get(held, 'catch') : null

function runStep(...[name, step, onError]: [string, () => unknown, OnError]): void {
  try {
    const answer = step()
    const onRejected = catchOf(answer)
    if (typeof onRejected === 'function') {
      Reflect.apply(onRejected, answer, [
        (error: unknown): void => {
          onError(name, error)
        }
      ])
    }
  } catch (error) {
    onError(name, error)
  }
}

// One step failing must not skip the ones after it: a missing tray icon
// once took Network sharing down.
export function runSteps(steps: readonly Step[], onError: OnError): void {
  for (const [name, step] of steps) runStep(name, step, onError)
}
