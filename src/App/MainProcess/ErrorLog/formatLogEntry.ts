import { stringOf } from './stringOf'

// Each field is capped: one error, perhaps from a compromised renderer,
// must not bloat the file. Truncated, not refused.
const MAX_MESSAGE = 4000
const MAX_STACK = 16_000
const MAX_CONTEXT = 1000

interface LogRecord {
  readonly source?: unknown
  readonly level?: unknown
  readonly message?: unknown
  readonly context?: unknown
  readonly appVersion?: unknown
  readonly platform?: unknown
  readonly stack?: unknown
}

const oneLine = (held: unknown, most: number): string => {
  const text = stringOf(held).replaceAll(/\s+/g, ' ').trim()
  return text.length > most ? `${text.slice(0, most)}…(truncated)` : text
}

const clampStack = (stack: unknown): string => {
  const text = stringOf(stack)
  return text.length > MAX_STACK ? `${text.slice(0, MAX_STACK)}\n…(truncated)` : text
}

// Every block starts at column 0 with its timestamp, which capLog splits on.
const headLine = (record: LogRecord, now: Date): string => {
  const source = oneLine(stringOf(record.source) || 'app', 40)
  const level = record.level === 'info' ? ' [info]' : ''
  return `[${now.toISOString()}] [${source}]${level} ${oneLine(record.message, MAX_MESSAGE)}`
}

const environmentOf = (record: LogRecord): string[] =>
  record.appVersion || record.platform
    ? [`  env: ${oneLine(`${stringOf(record.appVersion)} ${stringOf(record.platform)}`, 100)}`]
    : []

// One error, as the block the day's log holds of it.
export function formatLogEntry(record: LogRecord = {}, now = new Date()): string {
  const lines = [
    headLine(record, now),
    ...(record.context ? [`  context: ${oneLine(record.context, MAX_CONTEXT)}`] : []),
    ...environmentOf(record),
    ...(record.stack
      ? [
          clampStack(record.stack)
            .split('\n')
            .map((line) => `    ${line}`)
            .join('\n')
        ]
      : [])
  ]
  return `${lines.join('\n')}\n`
}
