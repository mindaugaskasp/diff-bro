export interface CastAllowance {
  readonly file: string
  readonly reason: string
}

// Files allowed an `as` cast. An entry is added only with a written reason.
export const CAST_ALLOWLIST: readonly CastAllowance[] = [
  {
    file: 'src/Shared/Kernel/brandOf.ts',
    reason: 'Branding is a cast by definition; this is the one place it is written.'
  }
]
