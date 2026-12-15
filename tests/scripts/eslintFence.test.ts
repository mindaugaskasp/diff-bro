// Hard rules 1 and 3. A later config block REPLACES no-restricted-imports, so a narrower block can drop a fence.
import { ESLint, type Linter } from 'eslint'
import { describe, expect, it } from 'vitest'

interface ImportBans {
  readonly severity: unknown
  readonly groups: readonly unknown[]
  readonly paths: readonly unknown[]
}

const RENDERER_FILES = [
  'src/App/RendererProcess/App.vue',
  'src/App/RendererProcess/Window/AppDialogs.vue',
  'src/App/RendererProcess/main.ts',
  'src/Modules/Vault/renderer.ts',
  'src/Modules/Vault/Renderer/vaultStore.ts',
  'src/Shared/Ui/Icons/AppIcon.vue'
]

const MAIN_FILES = [
  'src/App/MainProcess/startModules.ts',
  'src/App/WindowApi/index.ts',
  'src/Modules/Vault/Infrastructure/probe.ts',
  'src/Shared/Ipc/probe.ts'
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
  it.each(RENDERER_FILES)('%s still bans Node built-ins and electron', async (file) => {
    const bans = await importBans(file)
    expect(bans.severity).toBe(2)
    for (const banned of ['node:*', 'fs', 'child_process', 'crypto']) {
      expect(bans.groups).toContain(banned)
    }
    expect(bans.paths).toContain('electron')
  })
})

describe('the socket fence', () => {
  it.each(MAIN_FILES)('%s bans sockets and web modules', async (file) => {
    const { severity, paths } = await importBans(file)
    expect(severity).toBe(2)
    for (const banned of ['net', 'node:dgram', 'http', 'node:tls']) expect(paths).toContain(banned)
  })

  it('lets LAN Infrastructure open sockets, never a web request', async () => {
    const { paths } = await importBans('src/Modules/LAN/Infrastructure/probe.ts')
    expect(paths).not.toContain('net')
    expect(paths).toContain('https')
  })
})

async function importBanHits(file: string, source: string): Promise<Linter.LintMessage[]> {
  const [report] = await new ESLint().lintText(source, { filePath: file })
  return (report?.messages ?? []).filter((message) => message.ruleId === 'no-restricted-imports')
}

// A pattern ESLint's matcher cannot parse matches nothing and still looks enforced.
// Typed lint needs a file its project lists, so each probe borrows a real path.
describe('the import bans actually match', () => {
  it.each([
    ["import fs from 'fs'", 'a Node built-in'],
    ["import { readFile } from 'node:fs/promises'", 'a node: specifier'],
    ["import { ipcRenderer } from 'electron'", 'electron']
  ])('bans %s in the renderer (%s)', async (statement) => {
    expect(await importBanHits('src/App/RendererProcess/main.ts', `${statement}\n`)).toHaveLength(1)
  })

  it('bans a Node built-in in a component', async () => {
    const source = '<script setup lang="ts">\nimport fs from \'fs\'\nconsole.log(fs)\n</script>\n'
    expect(await importBanHits('src/App/RendererProcess/App.vue', source)).toHaveLength(1)
  })

  it('bans a socket in main', async () => {
    const source = "import net from 'node:net'\nexport default net\n"
    expect(await importBanHits('src/App/MainProcess/startModules.ts', source)).toHaveLength(1)
  })
})

const HTML_SINK_RULES = new Set(['no-restricted-properties', 'vue/no-restricted-v-bind'])

async function htmlSinkHits(file: string, source: string): Promise<Linter.LintMessage[]> {
  const [report] = await new ESLint().lintText(source, { filePath: file })
  return (report?.messages ?? []).filter((message) => HTML_SINK_RULES.has(message.ruleId ?? ''))
}

// Hard rule 8: every way to hand the page markup, not only v-html.
describe('the HTML sinks are banned in shipped code', () => {
  it.each([
    ['element.innerHTML = markup', 'writing innerHTML'],
    ['element.outerHTML = markup', 'writing outerHTML'],
    ['console.log(element.innerHTML)', 'reading innerHTML'],
    ['const { outerHTML } = element\nconsole.log(outerHTML)', 'destructuring outerHTML'],
    ["element.insertAdjacentHTML('beforeend', markup)", 'calling insertAdjacentHTML']
  ])('bans %s (%s)', async (statement) => {
    const source = `declare const element: HTMLElement\ndeclare const markup: string\n${statement}\n`
    expect(await htmlSinkHits('src/Shared/Ui/Icons/icons.ts', source)).toHaveLength(1)
  })

  it('bans binding innerHTML in a template', async () => {
    const source = [
      '<script setup lang="ts">',
      "const markup = 'x'",
      '</script>',
      '<template>',
      '  <div :inner-html="markup" />',
      '</template>',
      ''
    ].join('\n')
    expect(await htmlSinkHits('src/Shared/Ui/Icons/AppIcon.vue', source)).toHaveLength(1)
  })
})
