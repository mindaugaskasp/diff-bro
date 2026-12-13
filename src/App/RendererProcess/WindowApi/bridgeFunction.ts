type BridgeFunction = (...given: readonly unknown[]) => unknown

// A function the preload put on the window, bound to its bridge; undefined
// where there is none, as in a test's window or the launcher's.
export function bridgeFunction(name: string): BridgeFunction | undefined {
  const bridge: unknown = Reflect.get(window, 'api')
  if (typeof bridge !== 'object' || bridge === null) return undefined
  const member: unknown = Reflect.get(bridge, name)
  if (typeof member !== 'function') return undefined
  return (...given) => {
    const answer: unknown = Reflect.apply(member, bridge, given)
    return answer
  }
}
