// The channels main answers. Electron keeps no public list of them.
export function invokeHandlerNames(host: object): string[] | null {
  const kept: unknown = Reflect.get(host, '_invokeHandlers')
  return kept instanceof Map ? Array.from(kept.keys(), (name: unknown) => String(name)) : null
}
