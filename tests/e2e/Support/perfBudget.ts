import type { ElectronApplication, Page } from '@playwright/test'
import { closeSync, mkdtempSync, openSync, rmSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openSide } from './fixtures.ts'

const LARGE_LINES = 50_000
const FLUSH_AT = 1 << 20

function codeLine(index: number, isEdited: boolean): string {
  if (index % 10 === 0) {
    return `export function handler${String(index)}(input: Record<string, number>, flag = ${String(index % 3 === 0)}): number {`
  }
  if (index % 10 === 9) return '}'
  const operator = isEdited ? '*' : '+'
  const note = isEdited ? 'EDITED' : 'original'
  return `  const value${String(index)} = input['key${String(index)}'] ${operator} ${String(index)} // note ${note} line ${String(index)}`
}

function codeFileAt(...[path, lines, isEdited]: [string, number, boolean]): string {
  const file = openSync(path, 'w')
  let batch = ''
  for (let index = 0; index < lines; index++) {
    batch += `${codeLine(index, isEdited && index % 40 === 7)}\n`
    if (batch.length > FLUSH_AT) {
      writeSync(file, batch)
      batch = ''
    }
  }
  writeSync(file, batch)
  closeSync(file)
  return path
}

export interface LargePair {
  readonly dir: string
  readonly left: string
  readonly right: string
  readonly remove: () => void
}

export function largePairOnDisk(lines = LARGE_LINES): LargePair {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-perf-'))
  return {
    dir,
    left: codeFileAt(join(dir, 'large-left.ts'), lines, false),
    right: codeFileAt(join(dir, 'large-right.ts'), lines, true),
    remove: (): void => {
      rmSync(dir, { recursive: true, force: true })
    }
  }
}

export const DIFF_PAINTED = '.monaco-diff-editor .char-insert, .monaco-diff-editor .line-insert'

export async function openLargeComparison(
  ...[app, page, pair]: [ElectronApplication, Page, LargePair]
): Promise<void> {
  await openSide(app, page, 'left', pair.left)
  await openSide(app, page, 'right', pair.right)
  await page.locator(DIFF_PAINTED).first().waitFor()
}

// The fixture's DOM-snapshot trace works in the page on every action and skews any timing.
export async function pauseTracing(app: ElectronApplication): Promise<void> {
  await app.context().tracing.stop()
}

export async function resumeTracing(app: ElectronApplication): Promise<void> {
  await app.context().tracing.start({ screenshots: false, snapshots: false })
}

export async function rendererMetrics(
  app: ElectronApplication,
  page: Page
): Promise<() => Promise<Record<string, number>>> {
  const cdp = await app.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  return async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map((metric) => [metric.name, metric.value]))
  }
}

export const settle = (millis: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, millis)
  })
