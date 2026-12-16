// One stable key per finding. No line numbers: a key has to survive an edit above it.
import { z } from '../../src/Shared/Kernel/z.ts'

const NamedSchema = z.object({ name: z.string() })
const FindingSchema = z.union([NamedSchema, z.array(NamedSchema)])
const IssueSchema = z.looseObject({ file: z.string() })
export const KnipReportSchema = z.object({ issues: z.array(IssueSchema) })
export type KnipReport = z.infer<typeof KnipReportSchema>

const nameOf = (finding: z.infer<typeof FindingSchema>): string =>
  Array.isArray(finding) ? finding.map((part) => part.name).join('|') : finding.name

function findingNames(findings: unknown): string[] {
  if (!Array.isArray(findings)) return []
  return findings.flatMap((finding) => {
    const parsed = FindingSchema.safeParse(finding)
    return [parsed.success ? nameOf(parsed.data) : JSON.stringify(finding)]
  })
}

function issueKeys({ file, ...kinds }: KnipReport['issues'][number]): string[] {
  return Object.entries(kinds).flatMap(([kind, findings]) =>
    findingNames(findings).map((name) => `${kind} ${file} ${name}`)
  )
}

export function knipFindingKeys(report: KnipReport): string[] {
  return [...new Set(report.issues.flatMap(issueKeys))].toSorted()
}
