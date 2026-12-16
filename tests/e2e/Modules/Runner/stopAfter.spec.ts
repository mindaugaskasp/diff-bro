import type { ElectronApplication, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  closeSettings,
  enablePython,
  expect,
  PYTHON,
  stubMessageBox,
  test
} from '../../Support/fixtures.ts'
import { languageRow as row, openLanguages } from '../../Support/runnerPrograms.ts'

test.skip(PYTHON === null, 'needs python3 on the machine')

const SPEEDUP = 1000

const fieldOf = (source: unknown, key: string): unknown =>
  typeof source === 'object' && source !== null ? Reflect.get(source, key) : undefined

// Main's long timers run SPEEDUP times faster, so the real setTimeout path is what runs.
async function speedUpLongTimers(app: ElectronApplication): Promise<void> {
  await app.evaluate((_electron, speedup) => {
    const realSetTimeout = globalThis.setTimeout
    const longTimers: number[] = []
    Reflect.set(globalThis, 'longTimers', longTimers)
    Reflect.set(
      globalThis,
      'setTimeout',
      (callback: (...args: unknown[]) => void, delay: number, ...rest: unknown[]) => {
        if (delay < 10_000) return realSetTimeout(callback, delay, ...rest)
        longTimers.push(delay)
        return realSetTimeout(callback, delay / speedup, ...rest)
      }
    )
  }, SPEEDUP)
}
const longTimers = (app: ElectronApplication): Promise<unknown> =>
  app.evaluate((): unknown => Reflect.get(globalThis, 'longTimers'))

async function setStopAfter(page: Page, minutes: number): Promise<void> {
  const dialog = await openLanguages(page)
  const input = row(dialog, 'Python').getByRole('spinbutton', { name: /Stop after/ })
  await input.fill(String(minutes))
  await input.press('Tab')
  await expect(input).toHaveValue(String(minutes))
  await closeSettings(page)
  await expect(dialog).toBeHidden()
}

const startTicker = (
  page: Page
): Promise<{ readonly runId: string; readonly stopAfterMinutes: number }> =>
  page.evaluate(async () => {
    Reflect.set(globalThis, 'runExit', null)
    window.api.onRunExit((exit) => {
      Reflect.set(globalThis, 'runExit', exit)
    })
    const reply = await window.api.startRun({
      key: 'spec',
      language: 'python',
      code: 'import time\nwhile True:\n    time.sleep(0.1)'
    })
    if (!reply.ok || reply.value.kind !== 'started') throw new Error('the run did not start')
    return reply.value
  })
const runExit = (page: Page): Promise<unknown> =>
  page.evaluate((): unknown => Reflect.get(globalThis, 'runExit'))

test.beforeEach(async ({ app, page }) => {
  await enablePython(app, page)
  await stubMessageBox(app, 1)
  await speedUpLongTimers(app)
})

test('a run stops after the minutes set for its language', async ({ app, page }) => {
  await setStopAfter(page, 1)
  const reply = await startTicker(page)
  expect(reply.stopAfterMinutes).toBe(1)
  await expect.poll(() => runExit(page)).toMatchObject({ reason: 'timeout' })
  expect(await longTimers(app)).toEqual([60_000])
})

test('0 minutes arms no timer, so a run outlives the old 30 s until Stop', async ({
  app,
  page
}) => {
  await setStopAfter(page, 0)
  const { runId, stopAfterMinutes } = await startTicker(page)
  expect(stopAfterMinutes).toBe(0)
  // 1.5 s here is 25 minutes on main's sped-up clock.
  await page.waitForTimeout(1500)
  expect(await runExit(page)).toBeNull()
  expect(await longTimers(app)).toEqual([])
  await page.evaluate((id) => window.api.stopRun({ runId: id }), runId)
  await expect.poll(() => runExit(page)).toMatchObject({ reason: 'stopped' })
})

test('the minutes are kept in runners.json, and main refuses anything but whole minutes', async ({
  app,
  page
}) => {
  await setStopAfter(page, 7)
  const profileDir = await app.evaluate(({ app: electronApp }) => electronApp.getPath('userData'))
  const stored: unknown = JSON.parse(readFileSync(join(profileDir, 'runners.json'), 'utf8'))
  const python = fieldOf(fieldOf(stored, 'languages'), 'python')
  expect(fieldOf(python, 'stopAfterMinutes')).toBe(7)
  for (const bad of [-1, 1.5, '3', null, 100_000]) {
    // Each value is off the channel's schema on purpose, so the call goes past its type.
    const refusal = await page.evaluate(async (minutes) => {
      const setStopAfterOf: unknown = Reflect.get(window.api, 'setStopAfter')
      if (typeof setStopAfterOf !== 'function') throw new Error('window.api has no setStopAfter')
      const pending: unknown = Reflect.apply(setStopAfterOf, window.api, [
        { language: 'python', minutes }
      ])
      return Promise.resolve(pending).then(
        () => 'answered',
        (fault: unknown) =>
          String(
            typeof fault === 'object' && fault !== null ? Reflect.get(fault, 'message') : fault
          )
      )
    }, bad)
    expect(refusal).toMatch(/bad-request/)
  }
  const pythonStopAfter = await page.evaluate(async () => {
    const status = await window.api.runnerStatus({})
    return status.ok ? status.value.python.stopAfterMinutes : null
  })
  expect(pythonStopAfter).toBe(7)
})
