// What a saved diff's box is bound to: a diff nobody sent has an empty sender.
export function diffBinding(
  ...[id, createdAt, expiresAt, from]: [unknown, unknown, unknown, unknown?]
): string {
  return [id, createdAt, expiresAt, from ?? ''].join('|')
}
