export function failWith(header: string, findings: readonly string[]): void {
  if (findings.length === 0) return
  console.error(`\n${header}\n`)
  for (const finding of findings) console.error(`  ✗ ${finding}`)
  console.error('')
  process.exit(1)
}
