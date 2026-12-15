import { closeSync, mkdtempSync, openSync, rmSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openSide } from './fixtures.mjs'

const LARGE_LINES = 50_000

function codeLine(index, isEdited) {
  if (index % 10 === 0) {
    return `export function handler${index}(input: Record<string, number>, flag = ${index % 3 === 0}): number {`
  }
  if (index % 10 === 9) return '}'
  const operator = isEdited ? '*' : '+'
  const note = isEdited ? 'EDITED' : 'original'
  return `  const value${index} = input['key${index}'] ${operator} ${index} // note ${note} line ${index}`
}

function writeCodeFile(path, lines, { isEdited = false } = {}) {
  const fd = openSync(path, 'w')
  let batch = ''
  for (let index = 0; index < lines; index++) {
    batch += `${codeLine(index, isEdited && index % 40 === 7)}\n`
    if (batch.length > 1 << 20) {
      writeSync(fd, batch)
      batch = ''
    }
  }
  writeSync(fd, batch)
  closeSync(fd)
  return path
}

export function writeLargePair(lines = LARGE_LINES) {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-perf-'))
  return {
    dir,
    left: writeCodeFile(join(dir, 'large-left.ts'), lines),
    right: writeCodeFile(join(dir, 'large-right.ts'), lines, { isEdited: true }),
    remove: () => rmSync(dir, { recursive: true, force: true })
  }
}

export const DIFF_PAINTED = '.monaco-diff-editor .char-insert, .monaco-diff-editor .line-insert'

export async function openLargeComparison(app, page, pair) {
  await openSide(app, page, 'left', pair.left)
  await openSide(app, page, 'right', pair.right)
  await page.locator(DIFF_PAINTED).first().waitFor()
}

// The fixture's DOM-snapshot trace runs work in the page on every action and skews any timing.
export async function pauseTracing(app) {
  await app.context().tracing.stop()
}
export async function resumeTracing(app) {
  await app.context().tracing.start({ screenshots: false, snapshots: false })
}

export async function rendererMetrics(app, page) {
  const cdp = await app.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  return async () => {
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]))
  }
}

export const settle = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
