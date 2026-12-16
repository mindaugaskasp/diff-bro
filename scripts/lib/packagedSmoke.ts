import { z } from '../../src/Shared/Kernel/z.ts'

export const SmokeReportSchema = z.object({
  handlers: z.array(z.string()).nullable().catch(null),
  logDir: z.string().optional()
})
export type SmokeReport = z.infer<typeof SmokeReportSchema>

export interface SmokeRun {
  readonly report: SmokeReport | null
  readonly expected: readonly string[]
  readonly logText: string
  readonly since: number
}

interface LogBlock {
  readonly entry: RegExpExecArray
  readonly following: string[]
}

const INVOKE = /ipcRenderer\.invoke\(\s*'([^']+)'/g
// A channel the bundled preload defines, which it invokes by that name.
const DEFINED = /name:\s*["']([^"']+)["'],\s*method:/g
const ENTRY = /^\[(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\] \[([^\]]+)\]( \[info\])? (.*)$/
const FRAME = /^\s+at (.*)$/

const namesIn = (source: string, pattern: RegExp): string[] =>
  [...source.matchAll(pattern)].flatMap((match) => match[1] ?? [])

export const preloadChannels = (sources: readonly string[]): string[] =>
  [
    ...new Set(
      sources.flatMap((source) => [...namesIn(source, INVOKE), ...namesIn(source, DEFINED)])
    )
  ].toSorted()

export const missingChannels = (
  expected: readonly string[],
  handlers: readonly string[]
): string[] => expected.filter((channel) => !handlers.includes(channel))

function logBlocks(text: string): LogBlock[] {
  const blocks: LogBlock[] = []
  for (const line of text.split('\n')) {
    const entry = ENTRY.exec(line)
    if (entry === null) blocks.at(-1)?.following.push(line)
    else blocks.push({ entry, following: [] })
  }
  return blocks
}

function isCounted(stamp: string, informational: string | undefined, since: number): boolean {
  return Date.parse(stamp) >= since && informational === undefined
}

const firstFrame = (following: readonly string[]): string | undefined =>
  following.map((line) => FRAME.exec(line)?.[1]).find((frame) => frame !== undefined)

function errorLines({ entry, following }: LogBlock, since: number): string[] {
  const [, stamp = '', source = '', informational, message = ''] = entry
  if (!isCounted(stamp, informational, since)) return []
  const head = `[${source}] ${message}`
  const frame = firstFrame(following)
  return [frame === undefined ? head : `${head} (at ${frame})`]
}

// Each failure with the first stack frame under it, which is what points at the cause.
export const loggedErrors = (text: string, since: number): string[] =>
  logBlocks(text).flatMap((block) => errorLines(block, since))

export function smokeVerdict({ report, expected, logText, since }: SmokeRun): string[] {
  if (!report) return ['the renderer never reported ready']
  if (!report.handlers) return ['main could not list its IPC handlers']
  return [
    ...missingChannels(expected, report.handlers).map(
      (channel) => `no handler registered for '${channel}'`
    ),
    ...loggedErrors(logText, since)
  ]
}

const EXECUTABLES: readonly (readonly [RegExp, string])[] = [
  [/^win(-[a-z0-9]+)?-unpacked$/, 'Diff Bro.exe'],
  [/^mac(-[a-z0-9]+)?$/, 'Diff Bro.app/Contents/MacOS/Diff Bro'],
  [/^linux(-[a-z0-9]+)?-unpacked$/, 'diffbro']
]

export function packagedExecutable(distEntries: readonly string[]): string | null {
  for (const entry of distEntries) {
    const hit = EXECUTABLES.find(([dir]) => dir.test(entry))
    if (hit) return `${entry}/${hit[1]}`
  }
  return null
}
