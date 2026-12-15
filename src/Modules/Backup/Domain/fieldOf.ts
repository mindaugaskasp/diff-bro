// One field of a store read off disk, whatever the store turned out to be.
export function fieldOf(store: unknown, name: string): unknown {
  return typeof store === 'object' && store !== null ? Reflect.get(store, name) : undefined
}
