// Reads dependency-cruiser's summary. Kept free of Node so tests drive it with literal violations.
import { z } from '../../src/Shared/Kernel/z.ts'

const CYCLE_RULE = 'no-circular'

export const ViolationSchema = z.object({
  from: z.string(),
  to: z.string(),
  rule: z.object({ name: z.string(), severity: z.string() }),
  cycle: z.array(z.union([z.string(), z.object({ name: z.string() })])).optional()
})
export type Violation = z.infer<typeof ViolationSchema>
type CycleMember = NonNullable<Violation['cycle']>[number]

// Identity is the member SET: where the walk entered a cycle is directory order.
export const cycleKey = (members: readonly string[]): string =>
  [...new Set(members)].toSorted().join(' | ')

const memberName = (member: CycleMember): string =>
  typeof member === 'string' ? member : member.name

export function cycleKeysOf(violations: readonly Violation[]): string[] {
  const keys = violations
    .filter((violation) => violation.rule.name === CYCLE_RULE)
    .map((violation) => [violation.from, ...(violation.cycle ?? []).map(memberName)])
    .filter((members) => new Set(members).size > 1)
    .map(cycleKey)
  return [...new Set(keys)].toSorted()
}

export function boundaryFindings(violations: readonly Violation[]): string[] {
  return violations
    .filter((violation) => violation.rule.name !== CYCLE_RULE)
    .map((violation) =>
      violation.from === violation.to
        ? `${violation.rule.name}: ${violation.from}`
        : `${violation.rule.name}: ${violation.from} → ${violation.to}`
    )
}
