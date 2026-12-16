// Counts the raw strings still hardcoded in templates AND in <script setup>, and
// holds the number to a committed baseline, now 0. A baseline rather than `=== 0`
// so a surface that genuinely cannot be extracted gets one reviewed line.
//
//   node scripts/checkRawText.ts             fail if the count rose
//   node scripts/checkRawText.ts --retighten lower the baseline to today's
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from '../src/Shared/Kernel/z.ts'
import { eslintJsonCommand } from './lib/eslintRun.ts'
import { copyInScript, vueFiles } from './lib/scriptCopy.ts'
import { failureStdout } from './lib/stdoutOf.ts'

const BASELINE = fileURLToPath(new URL('./lib/rawTextBaseline.json', import.meta.url))
const root = fileURLToPath(new URL('..', import.meta.url))

const LintReportSchema = z.array(
  z.object({
    filePath: z.string(),
    messages: z.array(z.object({ ruleId: z.string().nullable(), fatal: z.boolean().optional() }))
  })
)
type LintReport = z.infer<typeof LintReportSchema>
const BaselineSchema = z.object({ max: z.number() })

// ESLint refuses a root that holds no component yet, so those are left out until one arrives.
const COPY_ROOTS = ['src/Modules', 'src/Shared', 'src/App'].filter(
  (dir) => vueFiles(join(root, dir)).length > 0
)

function eslintStdout(): string {
  const { command, args } = eslintJsonCommand({ config: 'eslint.i18n.ts', targets: COPY_ROOTS })
  try {
    return execFileSync(command, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (failure) {
    // A SPAWN failure has no stdout; reading it blindly became `JSON.parse(undefined)`.
    const stdout = failureStdout(failure)
    if (typeof stdout === 'string') return stdout
    const reason = failure instanceof Error ? failure.message : String(failure)
    throw new Error(`could not run eslint: ${reason}`, { cause: failure })
  }
}

function failOnUnparsed(report: LintReport): void {
  const unparsed = report.flatMap((file) =>
    file.messages.filter((message) => message.fatal).map(() => relative(root, file.filePath))
  )
  if (unparsed.length === 0) return
  console.error(
    `raw text: could not parse ${String(unparsed.length)} file(s), so they are unchecked:`
  )
  for (const file of unparsed) console.error(`  ✗ ${file}`)
  process.exit(1)
}

function failOnScriptCopy(): void {
  const inScript = COPY_ROOTS.flatMap((dir) => vueFiles(join(root, dir))).flatMap((file) =>
    copyInScript(file, root)
  )
  if (inScript.length === 0) return
  console.error(
    `raw UI copy in <script setup> (must be a catalogue key): ${String(inScript.length)}`
  )
  for (const hit of inScript) console.error(`  ${hit}`)
  process.exit(1)
}

function retighten(count: number, max: number): never {
  if (count < max) {
    writeFileSync(BASELINE, `${JSON.stringify({ max: count }, null, 2)}\n`)
    console.log(`raw text: baseline lowered ${String(max)} → ${String(count)}`)
  } else {
    console.log(`raw text: ${String(count)} — baseline ${String(max)} already tight`)
  }
  process.exit(0)
}

function holdBaseline(count: number, max: number): void {
  if (count > max) {
    console.error(
      `raw text: ${String(count)} hardcoded strings, baseline is ${String(max)} — extract, don't add.`
    )
    console.error('  Offenders: npx eslint --no-config-lookup -c eslint.i18n.ts src')
    process.exit(1)
  }
  if (count < max) {
    console.error(
      `raw text: ${String(count)} < baseline ${String(max)} — run --retighten to lock the win in.`
    )
    process.exit(1)
  }
}

const report = LintReportSchema.parse(JSON.parse(eslintStdout()))
failOnUnparsed(report)
failOnScriptCopy()
const count = report
  .flatMap((file) => file.messages)
  .filter((message) => message.ruleId?.endsWith('no-raw-text')).length
const { max } = BaselineSchema.parse(JSON.parse(readFileSync(BASELINE, 'utf8')))
if (process.argv.includes('--retighten')) retighten(count, max)
holdBaseline(count, max)
console.log(`raw text: ${String(count)} still hardcoded, held at the baseline`)
