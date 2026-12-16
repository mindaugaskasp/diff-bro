import type { Finding } from './Finding.ts'

const COLUMN = 17

const isUnderFloor = (finding: Finding): boolean => {
  const got = finding[finding.channel]
  return got === null || got < finding.floor
}

function cellFor(rows: readonly Finding[], theme: string, what: string): string {
  const hit = rows.find((row) => row.theme === theme && row.what === what)
  if (!hit) return '—'.padEnd(COLUMN)
  return `${String(hit[hit.channel])}${isUnderFloor(hit) ? ' ✗' : ''}`.padEnd(COLUMN)
}

function printSurfaceTable(
  findings: readonly Finding[],
  surface: string,
  themes: readonly string[]
): void {
  const rows = findings.filter((finding) => finding.surface === surface)
  const probes = [...new Set(rows.map((row) => row.what))]
  console.log(`\n${surface}`)
  console.log(
    `  ${'theme'.padEnd(10)}${probes.map((what) => what.slice(0, 15).padEnd(COLUMN)).join('')}`
  )
  for (const theme of themes) {
    const cells = probes.map((what) => cellFor(rows, theme, what))
    console.log(`  ${theme.toLowerCase().padEnd(10)}${cells.join('')}`)
  }
}

export function reportFindings(findings: readonly Finding[], themes: readonly string[]): void {
  for (const surface of new Set(findings.map((finding) => finding.surface)))
    printSurfaceTable(findings, surface, themes)
  const failed = findings.filter(isUnderFloor)
  console.log('')
  if (!failed.length) {
    console.log(
      `✓ theme sweep ok — ${String(findings.length)} measurements across ${String(themes.length)} themes`
    )
    return
  }
  console.log(`✗ theme sweep: ${String(failed.length)} measurement(s) under floor:`)
  for (const finding of failed)
    console.log(
      `  ${finding.theme} · ${finding.surface} · ${finding.what} — ${String(finding[finding.channel])} < ${String(finding.floor)}`
    )
  process.exitCode = 1
}
