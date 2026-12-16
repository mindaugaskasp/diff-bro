import type { ElectronApplication, Page } from '@playwright/test'
import { computedProbeStyles } from './computedProbeStyles.ts'
import type { Finding } from './Finding.ts'
import { launcherPage } from './launcher.ts'
import { type Measurement, measurementOf } from './measurementOf.ts'
import type { Probe, Surface } from './Surface.ts'

export interface SweepRun {
  readonly app: ElectronApplication
  readonly main: Page
  readonly profileDir: string
  readonly findings: Finding[]
}

type Measured = readonly [what: string, probe: Probe, got: Measurement | null]

async function measuredStyles(page: Page, selector: string): Promise<Measurement | null> {
  const styles = (await page.evaluate(computedProbeStyles, { probe: selector }))['probe']
  return styles ? measurementOf(styles) : null
}

async function measureHovered(page: Page, selector: string): Promise<Measurement | null> {
  await page.mouse.move(0, 0)
  await page.waitForTimeout(200)
  const rest = await measuredStyles(page, selector)
  if (!rest) return null
  await page.locator(selector).first().hover()
  await page.waitForTimeout(200)
  const styles = (await page.evaluate(computedProbeStyles, { probe: selector }))['probe']
  await page.mouse.move(0, 0)
  return styles ? measurementOf(styles, rest.face) : null
}

async function measuredProbes(page: Page, surface: Surface): Promise<Measured[]> {
  const entries = Object.entries(surface.probes)
  const resting = entries.filter(([, probe]) => probe[3] !== 'hover')
  const selectors = Object.fromEntries(resting.map(([what, [selector]]) => [what, selector]))
  const styles = await page.evaluate(computedProbeStyles, selectors)
  const measured: Measured[] = resting.map(([what, probe]) => {
    const found = styles[what]
    return [what, probe, found ? measurementOf(found) : null]
  })
  for (const [what, probe] of entries.filter(([, candidate]) => candidate[3] === 'hover'))
    measured.push([what, probe, await measureHovered(page, probe[0])])
  return measured
}

export async function sweepSurface(run: SweepRun, surface: Surface, theme: string): Promise<void> {
  const page = surface.window === 'launcher' ? await launcherPage(run.app, run.main) : run.main
  await surface.open(page, { profileDir: run.profileDir, app: run.app })
  await page.waitForTimeout(120)
  for (const [what, [, floor, channel = 'text'], got] of await measuredProbes(page, surface)) {
    if (got) run.findings.push({ theme, surface: surface.name, what, ...got, floor, channel })
  }
  await surface.close(page)
  await page.waitForTimeout(80)
}
