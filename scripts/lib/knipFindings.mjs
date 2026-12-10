// Flattens knip's JSON report into one stable key per finding. No line numbers:
// a key has to survive an edit above it.

const nameOf = (finding) =>
  Array.isArray(finding) ? finding.map((part) => part.name).join('|') : finding.name

/**
 * @param {{ issues: Record<string, unknown>[] }} report
 * @returns {string[]} `<kind> <file> <name>`, sorted
 */
export function knipFindingKeys(report) {
  const keys = report.issues.flatMap(({ file, ...kinds }) =>
    Object.entries(kinds).flatMap(([kind, findings]) =>
      Array.isArray(findings) ? findings.map((finding) => `${kind} ${file} ${nameOf(finding)}`) : []
    )
  )
  return [...new Set(keys)].sort()
}
