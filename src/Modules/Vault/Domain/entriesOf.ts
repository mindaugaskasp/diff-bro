export function entriesOf(store: unknown): unknown[] {
  if (typeof store !== 'object' || store === null) return []
  const entries: unknown = Reflect.get(store, 'entries')
  return Array.isArray(entries) ? entries : []
}
