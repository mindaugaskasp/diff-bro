// The nightly flake hunt's summary: which specs failed under --repeat-each, and how often.
// Usage: node scripts/flakeSummary.ts <playwright-json-report>
import { readFileSync } from 'node:fs'
import { type Report, flakeMarkdown, flakeTally } from './lib/flakeTally.ts'

const [path = 'flake.json'] = process.argv.slice(2)

function reportAt(file: string): Report {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'))
    return typeof parsed === 'object' && parsed !== null ? parsed : {}
  } catch {
    return {}
  }
}

process.stdout.write(flakeMarkdown(flakeTally(reportAt(path))))
