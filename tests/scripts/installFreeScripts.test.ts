import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { z } from '../../src/Shared/Kernel/z.ts'

const WORKFLOWS = '.github/workflows'
const INSTALL = /\bnpm ci\b/
const SCRIPT = /\bscripts\/[\w/]+\.ts\b/g
const IMPORT = /(?:\bfrom|^import) '([^']+)'$/gm

const WorkflowSchema = z.object({
  jobs: z.record(
    z.string(),
    z.object({ steps: z.array(z.object({ run: z.string().optional() })).optional() })
  )
})

function scriptsRunBeforeInstall(workflow: string): string[] {
  const { jobs } = WorkflowSchema.parse(parse(readFileSync(join(WORKFLOWS, workflow), 'utf8')))
  return Object.values(jobs).flatMap((job) => {
    const commands = (job.steps ?? []).map((step) => step.run ?? '')
    const installAt = commands.findIndex((command) => INSTALL.test(command))
    const uninstalled = installAt === -1 ? commands : commands.slice(0, installAt)
    return uninstalled.flatMap((command) => command.match(SCRIPT) ?? [])
  })
}

function packageImports(entry: string, seen = new Set<string>()): string[] {
  if (seen.has(entry)) return []
  seen.add(entry)
  const specifiers = [...readFileSync(entry, 'utf8').matchAll(IMPORT)].map((match) => match[1])
  return specifiers.flatMap((specifier) => {
    if (specifier === undefined || specifier.startsWith('node:')) return []
    if (!specifier.startsWith('.')) return [`${entry} imports ${specifier}`]
    return packageImports(normalize(join(dirname(entry), specifier)), seen)
  })
}

const entries = [...new Set(readdirSync(WORKFLOWS).flatMap(scriptsRunBeforeInstall))]

describe('a script a workflow runs before npm ci', () => {
  it('is found in the release workflow, so this suite guards something', () => {
    expect(entries).toContain('scripts/releaseVerified.ts')
    expect(entries).toContain('scripts/genHomebrewCask.ts')
    expect(entries.filter((entry) => !existsSync(entry))).toEqual([])
  })

  it('imports nothing from node_modules, which the job never installed', () => {
    expect(entries.flatMap((entry) => packageImports(entry))).toEqual([])
  })
})
