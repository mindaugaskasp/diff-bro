export function isSecretEntry(entry: unknown): boolean {
  return typeof entry === 'object' && entry !== null && Reflect.get(entry, 'secret') === true
}
