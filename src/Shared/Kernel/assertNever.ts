export function assertNever(unhandled: never): never {
  throw new TypeError(`Unhandled case: ${JSON.stringify(unhandled)}`)
}
