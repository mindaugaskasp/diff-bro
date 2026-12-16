// Dropping the env from `launchApp` fails nowhere near itself: the clipboard
// specs start reading each other's copies, intermittently and elsewhere.
import type { ElectronApplication } from '@playwright/test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, firstReadyPage, freshProfileDir, launchApp, test } from '../../Support/fixtures.ts'
import { displayFor, isX11 } from '../../Support/workerEnv.ts'

interface LaunchedEnv {
  readonly display: string | undefined
  readonly scratchDir: string
  readonly home: string | undefined
}

// Evaluating mid-startup can lose the call's promise to V8's GC. Wait out the startup.
const launchedEnv = async (app: ElectronApplication): Promise<LaunchedEnv> => {
  await firstReadyPage(app)
  return app.evaluate(({ app: electronApp }) => ({
    display: process.env['DISPLAY'],
    scratchDir: electronApp.getPath('temp'),
    home: process.env['HOME']
  }))
}

// Its own profile, so the paths can be asserted exactly rather than by shape.
test('the app scratch dirs are its own profile, not the worker', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    const seen = await launchedEnv(app)
    expect(seen.home).toBe(join(dir, 'home'))
    // app.getPath('temp') ignores TMPDIR on darwin; safe, since workerEnv throws on
    // a second worker off X11 and the clipboard sweep runs one profile deep.
    if (process.platform !== 'darwin') expect(seen.scratchDir).toBe(join(dir, 'tmp'))
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

// X11 only: macOS and Windows have one system clipboard and no per-worker display.
test('the app runs on this worker own display', async ({ app }) => {
  test.skip(!isX11, 'DISPLAY is X11-only')
  expect((await launchedEnv(app)).display).toBe(displayFor())
})
