// What a proposal's box is bound to: every plain field beside it.
export function proposalBinding(kept: {
  readonly id: unknown
  readonly kind: unknown
  readonly createdAt: unknown
  readonly expiresAt: unknown
}): string {
  return ['inbox', kept.id, kept.kind, kept.createdAt, kept.expiresAt].join('|')
}
