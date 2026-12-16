import { type ReporterDescription, defineConfig } from '@playwright/test'
import { DEFAULT_WORKERS } from './tests/e2e/Support/workerEnv.ts'

// The app's OWN Electron build, driven through Playwright's `_electron`: no web
// server and no bundled browser. Each test launches against a throwaway userData
// dir (tests/e2e/Support/fixtures.ts), so a run never touches real data.
const isCi = process.env['CI'] !== undefined && process.env['CI'] !== ''

const REPORTERS: ReporterDescription[] = isCi
  ? [['list'], ['github'], ['html', { open: 'never' }]]
  : [['list']]

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.spec\.ts$/,
  // By FILE, not by test: order within a spec is what the relaunch specs assume.
  fullyParallel: false,
  workers: Number(process.env['E2E_WORKERS']) || DEFAULT_WORKERS,
  forbidOnly: isCi,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: REPORTERS
})
