// The binding a snippet's box is sealed under from v2 on: the secret flag is
// in it, so a file edited to unmask a snippet no longer opens.
export function snippetBindingV2(bound: {
  readonly id: unknown
  readonly salt: unknown
  readonly createdAt: unknown
  readonly isSecret: boolean
}): string {
  const flag = bound.isSecret ? 'secret' : 'open'
  return ['snippet', 'v2', bound.id, bound.salt, bound.createdAt, flag].join('|')
}
