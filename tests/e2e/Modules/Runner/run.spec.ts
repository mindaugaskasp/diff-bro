import type { ElectronApplication, Page } from '@playwright/test'
import {
  enablePython as enable,
  expect,
  markSecret,
  PYTHON,
  showPanel,
  stubMessageBox,
  test
} from '../../Support/fixtures.ts'

test.skip(PYTHON === null, 'needs python3 on the machine')

type StartReply = Awaited<ReturnType<Window['api']['startRun']>>
type OutputChunk = Parameters<Parameters<Window['api']['onRunOutput']>[0]>[0]
type RunExit = Parameters<Parameters<Window['api']['onRunExit']>[0]>[0]

interface CollectedRun {
  readonly chunks: readonly OutputChunk[]
  readonly exit?: RunExit
  readonly reply?: StartReply
}

const fieldOf = (source: unknown, key: string): unknown =>
  typeof source === 'object' && source !== null ? Reflect.get(source, key) : undefined

async function enablePython(app: ElectronApplication, page: Page): Promise<void> {
  const reply = await enable(app, page)
  const status = fieldOf(fieldOf(reply, 'value'), 'status')
  expect(fieldOf(fieldOf(status, 'python'), 'isEnabled')).toBe(true)
}

// Collects a run through window.api, the way the pane will.
const runPython = (
  page: Page,
  code: string,
  snippetId: string | null = null
): Promise<CollectedRun> =>
  page.evaluate(
    async ({ code: source, snippetId: id }) => {
      const chunks: OutputChunk[] = []
      window.api.onRunOutput((chunk) => {
        chunks.push(chunk)
      })
      const exited = new Promise<RunExit>((resolve) => {
        window.api.onRunExit(resolve)
      })
      const reply = await window.api.startRun({
        key: 'spec',
        language: 'python',
        code: source,
        snippetId: id
      })
      if (!reply.ok || reply.value.kind !== 'started') return { chunks, reply }
      return { chunks, exit: await exited }
    },
    { code, snippetId }
  )

const joinedText = (chunks: readonly OutputChunk[]): string =>
  chunks.map((chunk) => chunk.text).join('')

// storeLoad is a legacy window.api method the bridge's type does not name.
const storedSnippets = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const load: unknown = Reflect.get(window.api, 'storeLoad')
    return typeof load === 'function' ? String(Reflect.apply(load, window.api, ['snippets'])) : ''
  })

function secretSnippetId(stored: string): string {
  const entries = fieldOf(JSON.parse(stored), 'entries')
  const listed: readonly unknown[] = Array.isArray(entries) ? entries : []
  const id = fieldOf(
    listed.find((entry) => fieldOf(entry, 'secret') === true),
    'id'
  )
  if (typeof id !== 'string') throw new Error('no secret snippet is stored')
  return id
}

// Support's markSecret takes a plain name; this row is told apart from its v2 by a pattern.
test('a run streams its output and reports how it ended', async ({ app, page }) => {
  await enablePython(app, page)
  const { chunks, exit } = await runPython(page, 'import sys\nprint("hi")\nsys.exit(3)')
  expect(joinedText(chunks)).toBe('hi\n')
  expect(exit).toMatchObject({ key: 'spec', reason: 'exit', code: 3 })
})

test('stderr comes through as its own stream', async ({ app, page }) => {
  await enablePython(app, page)
  const { chunks } = await runPython(page, 'raise ValueError("nope")')
  const errors = chunks.filter((chunk) => chunk.stream === 'err').map((chunk) => chunk.text)
  expect(errors.join('')).toContain('ValueError: nope')
})

test('the warning shows on the first run ever, and never again', async ({ app, page }) => {
  await enablePython(app, page)
  await app.evaluate(({ dialog }) => {
    const asked: (string | undefined)[] = []
    Reflect.set(globalThis, 'asked', asked)
    Object.assign(dialog, {
      showMessageBox: async (_window: unknown, options: Electron.MessageBoxOptions) => {
        asked.push(options.detail)
        return Promise.resolve({ response: 1 })
      }
    })
  })
  await runPython(page, 'print(1)')
  await runPython(page, 'print(2)')
  const asked = await app.evaluate((): string[] => {
    const stashed: unknown = Reflect.get(globalThis, 'asked')
    return Array.isArray(stashed)
      ? stashed.filter((detail): detail is string => typeof detail === 'string')
      : []
  })
  expect(asked).toHaveLength(1)
  expect(asked[0]).toContain('takes no responsibility')
})

test('cancelling the warning runs nothing, and it asks again next time', async ({ app, page }) => {
  await enablePython(app, page)
  await stubMessageBox(app, 0)
  const { reply } = await runPython(page, 'print(1)')
  expect(reply).toEqual({ ok: true, value: { kind: 'canceled' } })
  await stubMessageBox(app, 1)
  const { chunks } = await runPython(page, 'print(2)')
  expect(joinedText(chunks)).toBe('2\n')
})

test('a language that is off refuses', async ({ page }) => {
  const { reply } = await runPython(page, 'print(1)')
  expect(reply).toEqual({ ok: false, error: { code: 'not-enabled' } })
})

test('a secret snippet refuses', async ({ app, page }) => {
  await enablePython(app, page)
  await showPanel(page, 'snippets')
  await markSecret(page, /Example — Mermaid diagram(?!, v2)/)
  await expect.poll(() => storedSnippets(page)).toContain('"secret":true')
  const { reply } = await runPython(page, 'print(1)', secretSnippetId(await storedSnippets(page)))
  expect(reply).toEqual({ ok: false, error: { code: 'secret' } })
})

test('a run can be stopped', async ({ app, page }) => {
  await enablePython(app, page)
  await stubMessageBox(app, 1)
  const exit = await page.evaluate(async () => {
    const exited = new Promise<RunExit>((resolve) => {
      window.api.onRunExit(resolve)
    })
    const reply = await window.api.startRun({
      key: 'spec',
      language: 'python',
      code: 'import time\ntime.sleep(60)'
    })
    if (reply.ok && reply.value.kind === 'started') {
      const { runId } = reply.value
      setTimeout(() => {
        void window.api.stopRun({ runId })
      }, 200)
    }
    return exited
  })
  expect(exit.reason).toBe('stopped')
})
