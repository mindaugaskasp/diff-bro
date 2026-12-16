#!/usr/bin/env node
// Walks every surface through every theme and measures the computed contrast of each pair that
// carries meaning. Runs in the container (`make theme-sweep`): Playwright's _electron cannot launch
// this Electron on macOS.
import { _electron as electron } from '@playwright/test'
import { existsSync, rmSync } from 'node:fs'
import { THEMES } from '../src/Modules/Settings/Domain/Theme/themes.ts'
import { MAIN } from './lib/themeSweep/appPaths.ts'
import type { Finding } from './lib/themeSweep/Finding.ts'
import { loadStructureDiff, setTheme } from './lib/themeSweep/pageSteps.ts'
import { reportFindings } from './lib/themeSweep/reportFindings.ts'
import { scratchDirs } from './lib/themeSweep/scratchRepos.ts'
import { chosenSurfaces } from './lib/themeSweep/surfaces.ts'
import { sweepProfile } from './lib/themeSweep/sweepProfile.ts'
import { type SweepRun, sweepSurface } from './lib/themeSweep/sweepSurface.ts'

const THEME_LABELS = THEMES.map((theme) => theme.label)

async function sweepEveryTheme(run: SweepRun): Promise<void> {
  await run.main.waitForLoadState('domcontentloaded')
  await run.main.waitForTimeout(600)
  await loadStructureDiff(run.main)
  for (const theme of THEME_LABELS) {
    await setTheme(run.main, theme)
    for (const surface of chosenSurfaces()) await sweepSurface(run, surface, theme)
    process.stdout.write(`  ${theme.padEnd(9)} ✓\n`)
  }
}

async function sweep(): Promise<void> {
  if (!existsSync(MAIN)) {
    console.error(`Build missing (${MAIN}). Run 'npm run build' first.`)
    process.exit(1)
  }
  const profileDir = sweepProfile()
  const app = await electron.launch({ args: [MAIN, `--user-data-dir=${profileDir}`] })
  const findings: Finding[] = []
  try {
    await sweepEveryTheme({ app, main: await app.firstWindow(), profileDir, findings })
  } finally {
    await app.close()
    for (const dir of scratchDirs()) rmSync(dir, { recursive: true, force: true })
  }
  reportFindings(findings, THEME_LABELS)
}

sweep().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
