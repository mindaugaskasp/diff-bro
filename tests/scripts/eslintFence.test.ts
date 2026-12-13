// Hard rule 3. A later config block REPLACES no-restricted-imports, so a narrower block can drop the fence.
import { existsSync, readdirSync } from 'node:fs'
import { ESLint, type Linter } from 'eslint'
import { describe, expect, it } from 'vitest'

const FEATURES = 'src/renderer/src/features'
const sliceCount = (): number => (existsSync(FEATURES) ? readdirSync(FEATURES).length : 0)

interface ImportBans {
  readonly severity: unknown
  readonly groups: readonly unknown[]
  readonly paths: readonly unknown[]
}

const FENCED = [
  'src/renderer/src/utils/commands.js',
  'src/renderer/src/stores/uiStore.js',
  'src/renderer/src/composables/useCommands.js',
  'src/renderer/src/components/AppDialogs.vue',
  'src/renderer/src/App.vue'
]

const fieldOf = (source: unknown, field: string): unknown =>
  typeof source === 'object' && source !== null ? Reflect.get(source, field) : undefined

const entriesOf = (source: unknown): readonly unknown[] => (Array.isArray(source) ? source : [])

async function importBans(file: string): Promise<ImportBans> {
  const config: unknown = await new ESLint().calculateConfigForFile(file)
  const rule = entriesOf(fieldOf(fieldOf(config, 'rules'), 'no-restricted-imports'))
  const options = rule[1]
  return {
    severity: rule[0],
    groups: entriesOf(fieldOf(options, 'patterns')).flatMap((pattern) =>
      entriesOf(fieldOf(pattern, 'group'))
    ),
    paths: entriesOf(fieldOf(options, 'paths')).map((path) => fieldOf(path, 'name'))
  }
}

describe('the renderer/main fence survives every narrower config block', () => {
  it.each(FENCED)('%s still bans Node built-ins and electron', async (file) => {
    const bans = await importBans(file)
    expect(bans.severity).toBe(2)
    for (const banned of ['node:*', 'fs', 'child_process', 'crypto']) {
      expect(bans.groups).toContain(banned)
    }
    expect(bans.paths).toContain('electron')
  })

  it('keeps utils/ pure on top of the fence', async () => {
    const { groups } = await importBans('src/renderer/src/utils/commands.js')
    expect(groups).toContain('vue')
    expect(groups).toContain('**/features/**')
  })

  it('keeps the core unable to import a feature slice', async () => {
    const { groups } = await importBans('src/renderer/src/stores/uiStore.js')
    expect(groups).toContain('**/features/**')
  })
})

async function importBanHits(file: string, source: string): Promise<Linter.LintMessage[]> {
  const [report] = await new ESLint().lintText(source, { filePath: file })
  return (report?.messages ?? []).filter((message) => message.ruleId === 'no-restricted-imports')
}

const probeImporting = (file: string, specifier: string): string => {
  const body = `import x from ${specifier}`
  return file.endsWith('.vue')
    ? `<script setup>\n${body}\nconsole.log(x)\n</script>\n`
    : `${body}\nexport default x\n`
}

// A pattern ESLint's matcher cannot parse (`!(index)*`) matches nothing and still looks enforced.
describe('the import bans actually match', () => {
  it('bans reaching into a slice from outside it', async () => {
    const hits = await importBanHits(
      'src/renderer/src/components/Probe.vue',
      "<script setup>\nimport x from '../features/configBackup/configBackupStore'\nconsole.log(x)\n</script>\n"
    )
    expect(hits).toHaveLength(1)
  })

  it('allows importing the slice itself', async () => {
    const hits = await importBanHits(
      'src/renderer/src/components/Probe.vue',
      "<script setup>\nimport x from '../features/configBackup'\nconsole.log(x)\n</script>\n"
    )
    expect(hits).toEqual([])
  })

  it('lets a slice import the core it is allowed to read', async () => {
    const hits = await importBanHits(
      'src/renderer/src/features/configBackup/probe.js',
      "import x from '../../stores/uiStore'\nexport default x\n"
    )
    expect(hits).toEqual([])
  })

  // Inside a slice a sibling has no `features/` segment, and `../*/*` would ban the core too.
  it.skipIf(sliceCount() < 2).each([
    ['src/renderer/src/features/onboarding/probe.js', "'../imageExport/imageExportStore'"],
    [
      'src/renderer/src/features/onboarding/components/Probe.vue',
      "'../../imageExport/imageExportStore'"
    ],
    [
      'src/renderer/src/features/onboarding/components/Probe.vue',
      "'../../imageExport/components/SnippetShot.vue'"
    ]
  ])('bans a sibling slice reached from %s', async (file, specifier) => {
    expect(await importBanHits(file, probeImporting(file, specifier))).toHaveLength(1)
  })

  it.each([
    ['src/renderer/src/features/onboarding/probe.js', "'../imageExport'"],
    ['src/renderer/src/features/onboarding/probe.js', "'./onboardingStore'"],
    ['src/renderer/src/features/onboarding/probe.js', "'../../stores/uiStore'"],
    ['src/renderer/src/features/onboarding/components/Probe.vue', "'../../../stores/uiStore'"],
    ['src/renderer/src/features/onboarding/components/Probe.vue', "'../onboardingStore'"],
    [
      'src/renderer/src/features/onboarding/components/Probe.vue',
      "'../../../components/SidebarNav.vue'"
    ]
  ])('allows %s to import %s', async (file, specifier) => {
    expect(await importBanHits(file, probeImporting(file, specifier))).toEqual([])
  })

  it('bans a Node built-in in the renderer', async () => {
    const hits = await importBanHits(
      'src/renderer/src/utils/probe.js',
      "import fs from 'fs'\nexport default fs\n"
    )
    expect(hits).toHaveLength(1)
  })
})
