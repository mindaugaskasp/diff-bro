import type { Page } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Every DialogShell the app can show, reached through its store the way the
// action that raises it would. The dialog sweep's list, kept for the layout specs.

interface SeededKey {
  readonly fingerprint: string
  readonly label: string
  readonly email?: string
  readonly sign: string
  readonly box: string
}

export interface LibraryIds {
  readonly id: string
  readonly s1: string
  readonly s2: string
}

export interface DialogOpener {
  readonly id: string
  readonly open: (page: Page) => Promise<unknown>
}

const SEEDED_KEYS: readonly SeededKey[] = (
  [
    ['Ana Petrova', 'ana.petrova@example.com'],
    ['Ben Okafor', null],
    [
      'Dr. Alexandra Konstantinopoulou-Whitfield',
      'alexandra.konstantinopoulou-whitfield@research.example.org'
    ],
    ['Chen Wei', 'chen@example.com'],
    ['Platform team (shared)', 'platform@example.com']
  ] as const
).map(([label, email]) => ({
  fingerprint: randomBytes(16).toString('hex'),
  label,
  ...(email === null ? {} : { email }),
  sign: 'c2lnbg==',
  box: 'Ym94'
}))

export function seedTrustedKeys(dir: string): void {
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(SEEDED_KEYS))
}

export const inStores = (
  ...[page, source, arg = null]: [Page, string, unknown?]
): Promise<unknown> =>
  page.evaluate(
    `(async () => { const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia; const st = (id) => pinia._s.get(id); const a = ${JSON.stringify(arg)}; ${source} })()`
  )

export async function seedLibrary(page: Page): Promise<LibraryIds> {
  await inStores(
    page,
    `
    const d = st('diff')
    if (d.mode !== 'paste') d.togglePasteMode()
    d.pasteLeft = 'replicas: 3\\nimage: api:1.4.2\\nmemory: 512Mi\\n'
    d.pasteRight = 'replicas: 5\\nimage: api:1.5.0\\nmemory: 1Gi\\n'
    await d.comparePasted()
  `
  )
  const made = await inStores(
    page,
    `
    const id = await st('vault').save('Q3 pricing config — production vs staging rollout', 24, st('diff').snapshot(), ['config'])
    const sn = st('snippets')
    const s1 = await sn.create({ name: 'Release notes template', content: 'Release {{version}}\\nOwner: {{author}}\\n', language: 'markdown', tags: ['release'], shouldMark: false })
    const s2 = await sn.create({ name: 'Restart api deployment', content: 'kubectl rollout restart deployment/api', language: 'shell', tags: ['ops'], shouldMark: false })
    return { id, s1, s2 }
  `
  )
  return libraryIdsOf(made)
}

function libraryIdsOf(made: unknown): LibraryIds {
  const field = (name: string): string => {
    const found: unknown =
      typeof made === 'object' && made !== null ? Reflect.get(made, name) : null
    if (typeof found !== 'string') throw new Error(`the seeded library has no ${name}`)
    return found
  }
  return { id: field('id'), s1: field('s1'), s2: field('s2') }
}

const RESET = `
  Object.assign(st('ui'), { textTool: null, showCryptDialog: false, showSettingsDialog: false, showShortcutsDialog: false, showCommandPalette: false, mermaidView: null, settingsTab: null })
  Object.assign(st('diff'), { showSaveDialog: false, pendingReplace: null, pendingPick: null, cliBlocked: null })
  Object.assign(st('share'), { entryId: null, draft: null, snippet: null, pendingKey: null, pendingRemoval: null, isTrustedOpen: false, isKeyDialogOpen: false, isRotateOpen: false, sendFailure: null, isSavingToShare: false })
  st('email').draft = null
  st('imageExport').picture = null
  st('configBackup').mode = null
  Object.assign(st('snippets'), { pendingExport: null, isImportPending: false, pendingFill: null, pendingDelete: null })
  Object.assign(st('vault'), { pendingDelete: null, pendingRetag: null })
  Object.assign(st('tabs'), { pendingClose: null, pendingEvict: null })
  st('error').visible = false
  st('pasteToCompare').prompt = null
  st('openWith').prompt = null
  st('conflicts').isOpen = false
  Object.assign(st('lan'), { pairing: null, offerQueue: [], offers: [], confirmStop: null, revokedBy: null })
`

export const closeEveryDialog = (page: Page): Promise<unknown> => inStores(page, RESET)

const SETTINGS_PANES = [
  'appearance',
  'behaviour',
  'tours',
  'shortcuts',
  'languages',
  'claude',
  'cli',
  'email',
  'network',
  'storage',
  'limits',
  'logs'
]
const PERSON = { fp: 'a1b2c3', name: 'Ana’s MacBook Pro' }
const pairing = (stage: Readonly<Record<string, string>>): string =>
  `st('lan').pairing = ${JSON.stringify({ fp: 'a1b2c3d4', name: 'Ana’s MacBook Pro', expiresAt: Date.now() + 120000, id: 'p1', code: '482913', confirm: '7F3A 91C2', ...stage })}`
const LONG_SENDER = 'Dr. Alexandra Konstantinopoulou-Whitfield'

const seededKey = (place: number): SeededKey => {
  const key = SEEDED_KEYS[place]
  if (!key) throw new Error(`no seeded key ${String(place)}`)
  return key
}

// `ids` are the library rows seedLibrary made.
async function shareDiffTo(...[page, id, name]: [Page, string, string]): Promise<void> {
  await inStores(page, `st('share').shareEntry(a)`, id)
  await page.locator('.dialog .recipient', { hasText: name }).getByRole('checkbox').check()
}

export function dialogOpeners(ids: LibraryIds): DialogOpener[] {
  const key = seededKey(0)
  const far = seededKey(2)
  return [
    ...SETTINGS_PANES.map((pane) => ({
      id: `settings-${pane}`,
      open: (page: Page) => inStores(page, `st('ui').openSettings(a)`, pane)
    })),
    {
      id: 'keyboard-shortcuts',
      open: (page: Page) => inStores(page, `st('ui').showShortcutsDialog = true`)
    },
    { id: 'tool-crypt', open: (page: Page) => inStores(page, `st('ui').showCryptDialog = true`) },
    { id: 'backup', open: (page: Page) => inStores(page, `st('configBackup').open('backup')`) },
    { id: 'restore', open: (page: Page) => inStores(page, `st('configBackup').open('restore')`) },
    { id: 'share-key', open: (page: Page) => inStores(page, `st('share').openKeyDialog()`) },
    { id: 'rotate-key', open: (page: Page) => inStores(page, `st('share').openRotate()`) },
    { id: 'trusted-keys', open: (page: Page) => inStores(page, `st('share').openTrusted()`) },
    {
      id: 'add-trusted-key',
      open: (page: Page) =>
        inStores(
          page,
          `st('share').pendingKey = { key: { sign: 'c2lnbg==', box: 'Ym94', label: 'Ana Petrova' }, fingerprint: 'f3a91c0e5b7d2a4468c1e09b3f7a5d21', label: 'Ana Petrova', vouchedBy: null }`
        )
    },
    {
      id: 'remove-trusted-key',
      open: (page: Page) =>
        inStores(page, `st('share').pendingRemoval = a`, {
          fingerprint: far.fingerprint,
          label: far.label,
          email: far.email
        })
    },
    { id: 'share-diff', open: (page: Page) => inStores(page, `st('share').shareEntry(a)`, ids.id) },
    // With someone picked the row gains its second way out: one with an address, one without.
    { id: 'share-diff-to-ana', open: (page: Page) => shareDiffTo(page, ids.id, 'Ana Petrova') },
    { id: 'share-diff-to-ben', open: (page: Page) => shareDiffTo(page, ids.id, 'Ben Okafor') },
    {
      id: 'share-snippet',
      open: (page: Page) => inStores(page, `st('share').shareSnippet(a)`, ids.s2)
    },
    {
      id: 'send-failed',
      open: (page: Page) =>
        inStores(page, `st('share').sendFailure = a`, {
          names: [key.label, far.label],
          fingerprints: [key.fingerprint],
          isSnippet: false,
          draft: null,
          entryId: ids.id
        })
    },
    {
      id: 'email-handoff',
      open: (page: Page) =>
        inStores(page, `st('email').draft = a`, {
          recipientFps: [key.fingerprint, far.fingerprint],
          to: [
            { label: key.label, email: key.email },
            { label: far.label, email: far.email }
          ]
        })
    },
    {
      id: 'image-export',
      open: (page: Page) => inStores(page, `await st('imageExport').exportCurrent()`)
    },
    { id: 'save-diff', open: (page: Page) => inStores(page, `st('diff').showSaveDialog = true`) },
    {
      id: 'replace-diff',
      open: (page: Page) =>
        inStores(
          page,
          `st('diff').pendingReplace = [{ name: 'deploy.production.yaml', content: 'a' }, { name: 'deploy.staging.yaml', content: 'b' }]`
        )
    },
    {
      id: 'paste-overwrite',
      open: (page: Page) => inStores(page, `st('pasteToCompare').prompt = 'overwrite'`)
    },
    {
      id: 'cli-blocked',
      open: (page: Page) =>
        inStores(page, `st('diff').cliBlocked = 'deploy.production.yaml and deploy.staging.yaml'`)
    },
    {
      id: 'compare-prompt',
      open: (page: Page) =>
        inStores(
          page,
          `st('openWith').prompt = { previous: 'pricing-config.production.yaml', next: 'pricing-config.staging-eu-west-1.yaml' }; st('openWith').settle = () => {}`
        )
    },
    {
      id: 'merge-conflicts',
      open: (page: Page) =>
        inStores(
          page,
          `Object.assign(st('merge'), { oursName: 'main', theirsName: 'feature/pricing-tiers-eu-rollout' }); Object.assign(st('conflicts'), { rows: a, at: 0, isOpen: true, isLive: true })`,
          [
            { name: 'pricing.ts', dir: 'src/Billing', tally: 3, state: 'open' },
            { name: 'README.md', dir: '', tally: 2, state: 'done' }
          ]
        )
    },
    {
      id: 'error-report',
      open: (page: Page) =>
        inStores(
          page,
          `Object.assign(st('error'), { lastError: { message: "Cannot read properties of undefined (reading 'length')", when: Date.now() }, visible: true })`
        )
    },
    {
      id: 'snippet-export',
      open: (page: Page) => inStores(page, `st('snippets').askExport({ all: true })`)
    },
    {
      id: 'snippet-import',
      open: (page: Page) => inStores(page, `st('snippets').isImportPending = true`)
    },
    {
      id: 'snippet-delete',
      open: (page: Page) =>
        inStores(
          page,
          `st('snippets').requestDelete('snippet', a, 'Restart api deployment')`,
          ids.s2
        )
    },
    {
      id: 'snippet-fill',
      open: (page: Page) =>
        inStores(
          page,
          `st('snippets').askFill({ name: 'Release notes template', content: 'Release {{version}}\\nOwner: {{author}}\\n', snippetId: a })`,
          ids.s1
        )
    },
    {
      id: 'diff-delete',
      open: (page: Page) =>
        inStores(page, `st('vault').requestDelete(a, 'Q3 pricing config')`, ids.id)
    },
    {
      id: 'diff-retag',
      open: (page: Page) => inStores(page, `st('vault').requestRetag(a)`, ids.id)
    },
    {
      id: 'tab-close',
      open: (page: Page) => inStores(page, `const t = st('tabs'); t.pendingClose = [t.activeId]`)
    },
    {
      id: 'tab-evict',
      open: (page: Page) =>
        inStores(
          page,
          `const t = st('tabs'); t.pendingEvict = { id: t.tabs[0].id, snapshot: {}, options: undefined }`
        )
    },
    {
      id: 'lan-add-code',
      open: (page: Page) => inStores(page, pairing({ role: 'adder', stage: 'enter-code' }))
    },
    {
      id: 'lan-show-code',
      open: (page: Page) => inStores(page, pairing({ role: 'holder', stage: 'show-code' }))
    },
    {
      id: 'lan-confirm',
      open: (page: Page) => inStores(page, pairing({ role: 'holder', stage: 'confirm' }))
    },
    {
      id: 'lan-confirming',
      open: (page: Page) => inStores(page, pairing({ role: 'adder', stage: 'confirming' }))
    },
    {
      id: 'lan-mismatch',
      open: (page: Page) => inStores(page, pairing({ role: 'adder', stage: 'mismatch' }))
    },
    {
      id: 'lan-offer',
      open: (page: Page) =>
        inStores(page, `const l = st('lan'); l.offers = a; l.offerQueue = a.map((o) => o.id)`, [
          {
            id: 'o1',
            kind: 'diff',
            name: 'Q3 pricing config',
            from: LONG_SENDER,
            fromFp: 'ab',
            expiresAt: Date.now() + 3 * 864e5,
            size: 1200
          }
        ])
    },
    { id: 'lan-stop', open: (page: Page) => inStores(page, `st('lan').confirmStop = a`, PERSON) },
    { id: 'lan-revoked', open: (page: Page) => inStores(page, `st('lan').revokedBy = a`, PERSON) }
  ]
}
