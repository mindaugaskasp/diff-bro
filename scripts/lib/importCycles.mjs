// Reads dependency-cruiser's summary. Kept free of Node so tests drive it with
// literal violations.

const CYCLE_RULE = 'no-circular'

/** Identity is the member SET: where the walk entered a cycle is directory order. */
export const cycleKey = (members) => [...new Set(members)].sort().join(' | ')

const memberName = (member) => (typeof member === 'string' ? member : member.name)

/**
 * @typedef {{ from: string, to: string, rule: { name: string, severity: string }, cycle?: (string | { name: string })[] }} Violation
 */

/**
 * @param {Violation[]} violations
 * @returns {string[]} one key per cycle, sorted; a file importing itself is not a cycle
 */
export function cycleKeysOf(violations) {
  const keys = violations
    .filter((violation) => violation.rule.name === CYCLE_RULE)
    .map((violation) => [violation.from, ...(violation.cycle ?? []).map(memberName)])
    .filter((members) => new Set(members).size > 1)
    .map(cycleKey)
  return [...new Set(keys)].sort()
}

/**
 * @param {Violation[]} violations
 * @returns {string[]}
 */
export function boundaryFindings(violations) {
  return violations
    .filter((violation) => violation.rule.name !== CYCLE_RULE)
    .map((violation) =>
      violation.from === violation.to
        ? `${violation.rule.name}: ${violation.from}`
        : `${violation.rule.name}: ${violation.from} → ${violation.to}`
    )
}
