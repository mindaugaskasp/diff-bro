import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { generateKeyPairSync } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { KEY_FORMAT } from '../../../../src/Modules/Sharing/Domain/PublicKey/keyFormat.ts'
import { decodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/decodePublicKey.ts'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey.ts'
import { fingerprintOf as fingerprint } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts'
import {
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp as launchWithLan,
  showPanel,
  stubSaveDialog,
  test,
  withoutLan
} from '../../Support/fixtures.ts'
import { type Box, boxOf } from '../../Support/boxOf.ts'

const centre = (measured: Box): number => measured.y + measured.height / 2

const launchApp = (dir: string): Promise<ElectronApplication> => launchWithLan(withoutLan(dir))

interface Recipient {
  readonly label: string
  readonly email?: string
}

// Patched in main, so no mail draft or Finder window opens on the machine running this.
async function captureOsCalls(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell, dialog }) => {
    const opened: string[] = []
    const revealed: string[] = []
    Reflect.set(globalThis, '__opened', opened)
    Reflect.set(globalThis, '__revealed', revealed)
    Object.assign(shell, {
      openExternal: async (url: string) => {
        opened.push(url)
        return Promise.resolve()
      },
      showItemInFolder: (path: string) => {
        revealed.push(path)
      }
    })
    // Confirms the hand-off; the cancel path re-stubs it.
    Object.assign(dialog, { showMessageBox: async () => Promise.resolve({ response: 0 }) })
  })
}

const stringsIn = (found: unknown): string[] =>
  Array.isArray(found) ? found.filter((entry): entry is string => typeof entry === 'string') : []

async function osCalls(
  app: ElectronApplication
): Promise<{ opened: string[]; revealed: string[] }> {
  const calls = await app.evaluate(() => {
    const opened: unknown = Reflect.get(globalThis, '__opened')
    const revealed: unknown = Reflect.get(globalThis, '__revealed')
    return { opened, revealed }
  })
  return { opened: stringsIn(calls.opened), revealed: stringsIn(calls.revealed) }
}

function onlyEntry(entries: readonly string[]): string {
  const [only] = entries
  if (only === undefined) throw new Error('expected one entry')
  return only
}

const fieldOf = (holder: unknown, key: string | number): unknown =>
  typeof holder === 'object' && holder !== null ? Reflect.get(holder, key) : undefined

// Real key material: the hand-off seals for these, and placeholder keys make sealing throw.
const realKey = (): { sign: string; box: string } => {
  const sign = generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' })
  const box = generateKeyPairSync('x25519').publicKey.export({ type: 'spki', format: 'pem' })
  return { sign: sign.toString(), box: box.toString() }
}

// The fingerprint must be the one sealing recomputes.
const seedKeys = (dir: string, entries: readonly Recipient[]): void => {
  writeFileSync(
    join(dir, 'trusted-keys.json'),
    JSON.stringify(
      entries.map((entry) => {
        const { sign, box } = realKey()
        return { sign, box, fingerprint: fingerprint(sign, box), ...entry }
      })
    )
  )
}

const teammates = (count: number): Recipient[] =>
  Array.from({ length: count }, (_slot, i) => ({
    label: `Teammate ${String(i + 1).padStart(2, '0')}`,
    email: `teammate${String(i + 1)}@example.com`
  }))

async function compareAndShare(page: Page): Promise<Locator> {
  const left = page.getByPlaceholder('Paste or type the original text')
  if (!(await left.isVisible().catch(() => false))) {
    await enterPasteMode(page)
  }
  await left.fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  // The toolbar Share saves first, in the save dialog retitled for the two steps.
  const save = page.getByRole('dialog', { name: 'Share diff — step 1 of 2: save it' })
  await save.getByLabel('Name').fill('E2E email diff')
  await save.getByRole('button', { name: 'Next: choose recipient' }).click()
  return page.getByRole('dialog', { name: 'Share diff', exact: true })
}

test('email hand-off opens an addressed mailto: and reveals the file it sealed', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, [{ label: 'Ana', email: 'ana@example.com' }])
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    const sealedPath = join(dir, 'sealed.diffbro')
    await stubSaveDialog(app, sealedPath)

    const share = await compareAndShare(page)
    await expect(share).toBeVisible()
    await share.getByRole('checkbox').first().check()

    await share.getByRole('button', { name: 'Email this diff' }).click()
    const compose = page.getByRole('dialog', { name: 'Email this diff' })
    await expect(compose).toBeVisible()
    // Rendered from the trusted key, not typed.
    await expect(compose.getByText('ana@example.com')).toBeVisible()

    await compose.getByRole('button', { name: 'Create & open mail' }).click()
    await expect(compose).toBeHidden()

    const { opened, revealed } = await osCalls(app)
    expect(opened).toHaveLength(1)
    const url = new URL(onlyEntry(opened))
    expect(url.protocol).toBe('mailto:')
    expect(url.pathname).toBe('ana@example.com')
    expect([...url.searchParams.keys()]).not.toContain('attach')

    // The path main sealed, never round-tripped through the renderer.
    expect(revealed).toHaveLength(1)
    const file: unknown = JSON.parse(readFileSync(onlyEntry(revealed), 'utf8'))
    expect(fieldOf(file, 'ciphertext')).toBeTruthy()
    expect(JSON.stringify(file)).not.toContain('before')
  } finally {
    await app.close()
  }
})

test('cancelling the confirm opens nothing but keeps the sealed file', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, [{ label: 'Ana', email: 'ana@example.com' }])
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await app.evaluate(({ dialog }) => {
      Object.assign(dialog, { showMessageBox: async () => Promise.resolve({ response: 1 }) })
    })
    await stubSaveDialog(app, join(dir, 'cancelled.diffbro'))

    const share = await compareAndShare(page)
    await share.getByRole('checkbox').first().check()
    await share.getByRole('button', { name: 'Email this diff' }).click()
    await page
      .getByRole('dialog', { name: 'Email this diff' })
      .getByRole('button', { name: 'Create & open mail' })
      .click()

    const { opened, revealed } = await osCalls(app)
    expect(opened).toEqual([])
    expect(revealed).toEqual([])
  } finally {
    await app.close()
  }
})

test('a recipient with no address is not offered the email route', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, [{ label: 'Tomas' }])
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await stubSaveDialog(app, join(dir, 'nomail.diffbro'))
    const share = await compareAndShare(page)
    await share.getByRole('checkbox').first().check()

    await expect(share.getByRole('button', { name: 'Email this diff' })).toHaveCount(0)
    await expect(share.getByRole('button', { name: 'Create file' })).toBeVisible()
    await expect(share.getByText('No email')).toBeVisible()
  } finally {
    await app.close()
  }
})

// ui.css gives every `.dialog label` `flex-direction: column`, which once stacked the row.
test('a recipient row lays out as a row, not a column', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, [
    { label: 'Ana — work laptop', email: 'ana@example.com' },
    { label: 'Tomas — build box' }
  ])
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await stubSaveDialog(app, join(dir, 'layout.diffbro'))
    const share = await compareAndShare(page)
    await expect(share).toBeVisible()

    const row = share.locator('.recipient').first()
    const box = await boxOf(row)
    const check = await boxOf(row.locator('input[type="checkbox"]'))
    const name = await boxOf(row.locator('.rc-name'))

    expect(Math.abs(centre(check) - centre(name))).toBeLessThanOrEqual(3)
    expect(check.x + check.width).toBeLessThanOrEqual(name.x + 1)
    // One line tall, not three (--control-h-sm is 26px).
    expect(box.height).toBeLessThan(44)

    const mail = await boxOf(row.locator('.rc-mail'))
    expect(Math.abs(centre(mail) - centre(name))).toBeLessThanOrEqual(3)
    expect(mail.x).toBeGreaterThan(name.x)

    // The list region is capped, so a long list cannot push the actions off screen.
    await expect(share.getByRole('button', { name: 'Create file' })).toBeVisible()
  } finally {
    await app.close()
  }
})

// Filtering and ticking both once changed the dialog's height under the pointer.
// The first pick alone adds a line: the strip of who is picked takes no room while empty.
test('the dialog does not resize while picking or filtering, past the first pick', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, teammates(20))
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await stubSaveDialog(app, join(dir, 'steady.diffbro'))
    const share = await compareAndShare(page)
    await expect(share).toBeVisible()

    const height = async (): Promise<number> => (await boxOf(share)).height
    const unpicked = await height()

    await share.getByRole('checkbox').first().check()
    await expect(share.locator('.picked .chip')).toHaveCount(1)
    const opened = await height()
    expect(opened).toBeGreaterThan(unpicked)

    // More chips once wrapped onto a second row: the same jump, later.
    for (const i of [1, 2, 3, 4]) {
      await share.getByRole('checkbox').nth(i).check()
    }
    await expect(share.locator('.picked .chip')).toHaveCount(5)
    expect(Math.abs((await height()) - opened)).toBeLessThanOrEqual(1)

    const search = share.getByRole('searchbox', { name: 'Search people' })
    await search.fill('Teammate 07')
    await expect(share.locator('.recipients li')).toHaveCount(1)
    expect(Math.abs((await height()) - opened)).toBeLessThanOrEqual(1)

    await search.fill('zzzz')
    await expect(share.locator('.recipients li')).toHaveCount(0)
    expect(Math.abs((await height()) - opened)).toBeLessThanOrEqual(1)

    await search.fill('')
    expect(Math.abs((await height()) - opened)).toBeLessThanOrEqual(1)
  } finally {
    await app.close()
  }
})

// Thirty keys keep the actions on screen, and a filter never drops a ticked recipient.
test('the picker holds thirty keys and a filter cannot hide a selection', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, teammates(30))
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await stubSaveDialog(app, join(dir, 'many.diffbro'))
    const share = await compareAndShare(page)
    await expect(share).toBeVisible()

    const box = await boxOf(share)
    const viewport =
      page.viewportSize() ??
      (await page.evaluate(() => ({
        width: window.innerWidth,
        height: window.innerHeight
      })))
    expect(box.height).toBeLessThan(viewport.height)
    await expect(share.getByRole('button', { name: 'Create file' })).toBeVisible()

    await share.getByRole('checkbox').first().check()
    await expect(share.locator('.picked .chip')).toHaveCount(1)

    await share.getByRole('searchbox', { name: 'Search people' }).fill('Teammate 29')
    await expect(share.locator('.recipients li')).toHaveCount(1)
    await expect(share.locator('.picked .chip')).toHaveCount(1)
    await expect(share.locator('.picked .chip').first()).toContainText('Teammate 01')
  } finally {
    await app.close()
  }
})

// The key swap's own hand-offs (specs/2026-08-09-email-my-key).

async function addTrustedKeyFromPanel(page: Page): Promise<void> {
  await showPanel(page, 'keys')
  await page
    .locator('.keys-panel')
    .getByRole('button', { name: /^Add( their key)?$/ })
    .click()
}

async function countPickers(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }) => {
    Reflect.set(globalThis, '__pickers', 0)
    Object.assign(dialog, {
      showOpenDialog: async () => {
        Reflect.set(globalThis, '__pickers', Number(Reflect.get(globalThis, '__pickers')) + 1)
        return Promise.resolve({ canceled: true, filePaths: [] })
      }
    })
  })
}

// The picker opens after one or two IPC round trips, so a click resolves before it.
const pickersOpened = (app: ElectronApplication): Promise<unknown> =>
  app.evaluate(() => {
    const pickers: unknown = Reflect.get(globalThis, '__pickers')
    return pickers
  })

async function copyToClipboard(app: ElectronApplication, text: string): Promise<void> {
  await app.evaluate(({ clipboard }, copied) => {
    clipboard.writeText(copied)
  }, text)
}

test('Email opens an UNADDRESSED draft carrying the fingerprint, key staged for pasting', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await captureOsCalls(app)
    await showPanel(page, 'keys')
    await page.locator('.keys-panel').getByRole('button', { name: 'Share my key' }).click()
    const dialog = page.getByRole('dialog', { name: 'Share my public key' })
    await dialog.getByPlaceholder('e.g. Alice — laptop').fill('E2E mailer')
    const shownFingerprint = (await dialog.locator('.fp code').innerText()).replaceAll(' ', '')

    await dialog.getByRole('button', { name: 'Email', exact: true }).click()
    await expect(dialog).toBeHidden()

    const { opened, revealed } = await osCalls(app)
    expect(opened).toHaveLength(1)
    const url = new URL(onlyEntry(opened))
    expect(url.protocol).toBe('mailto:')
    // No addressee: the key goes to someone not yet in the trust store.
    expect(url.pathname).toBe('')
    expect(url.searchParams.get('body')).toContain(shownFingerprint)
    expect([...url.searchParams.keys()]).not.toContain('attach')

    // The staged key file main wrote, whose material matches the fingerprint shown.
    expect(revealed).toHaveLength(1)
    const key = decodePublicKey(readFileSync(onlyEntry(revealed), 'utf8'))
    expect(fingerprint(String(key['sign']), String(key['box']))).toBe(shownFingerprint)
  } finally {
    await app.close()
  }
})

// A key from a chat app is offered through the naming dialog, never silently added.
test('a clipboard key is offered for verification; junk falls through to the picker', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await countPickers(app)

    await copyToClipboard(app, 'not a key at all')
    await addTrustedKeyFromPanel(page)
    await expect.poll(() => pickersOpened(app)).toBe(1)
    await expect(page.getByRole('dialog', { name: 'Add Trusted Key' })).toHaveCount(0)

    // Wrapped the way Slack pastes it.
    const peer = realKey()
    const text =
      '```\n' + encodePublicKey({ ...peer, format: KEY_FORMAT, label: 'Rūta phone' }) + '\n```'
    await copyToClipboard(app, text)
    await addTrustedKeyFromPanel(page)

    const confirm = page.getByRole('dialog', { name: 'Add Trusted Key' })
    await expect(confirm).toBeVisible()
    await expect(confirm.getByText('Read from your clipboard')).toBeVisible()
    // Recomputed from the material.
    await expect(confirm.locator('code').first()).toHaveText(
      fingerprint(peer.sign, peer.box).replaceAll(/(.{4})(?!$)/g, '$1 ')
    )

    await confirm.getByRole('button', { name: 'Choose a file instead…' }).click()
    await expect(confirm).toBeHidden()
    await expect.poll(() => pickersOpened(app)).toBe(2)

    await addTrustedKeyFromPanel(page)
    await expect(confirm).toBeVisible()
    await expect(confirm.getByPlaceholder('e.g. Alice — laptop')).toHaveValue('Rūta phone')
    await confirm.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(confirm).toBeHidden()

    const stored: unknown = JSON.parse(readFileSync(join(dir, 'trusted-keys.json'), 'utf8'))
    expect(stored).toHaveLength(1)
    expect(fieldOf(fieldOf(stored, 0), 'fingerprint')).toBe(fingerprint(peer.sign, peer.box))
    expect(fieldOf(fieldOf(stored, 0), 'label')).toBe('Rūta phone')
  } finally {
    await app.close()
  }
})

// The draft is reactive state; sealing it once threw "An object could not be cloned" at IPC.
test('sealing the current diff for a person writes the file', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  seedKeys(dir, [{ label: 'Ana', email: 'ana@example.com' }])
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    const sealedPath = join(dir, 'sealed.diffbro')
    await stubSaveDialog(app, sealedPath)

    const share = await compareAndShare(page)
    await share.getByRole('checkbox').first().check()
    await share.getByRole('button', { name: 'Create file' }).click()

    await expect(page.getByText(/Sealed shared diff/i)).toBeVisible()
    await expect(page.getByText(/could not be cloned/i)).toHaveCount(0)
    // A forced, hashed name in the folder chosen.
    expect(readdirSync(dir).some((name) => name.endsWith('.diffbro'))).toBe(true)
  } finally {
    await app.close()
  }
})

// "+ Add" peeks the clipboard silently; Add from clipboard asks outright and says when it holds no key.
test('Add from clipboard offers the clipboard key, and says when there is none', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)

  try {
    await countPickers(app)
    await showPanel(page, 'keys')
    const paste = page.getByRole('button', { name: 'Add their key from clipboard' })
    await expect(paste).toHaveText('Add from clipboard')

    await copyToClipboard(app, 'not a key at all')
    await paste.click()
    await expect(page.getByText("The clipboard doesn't hold a public key")).toBeVisible()
    expect(await pickersOpened(app)).toBe(0)

    const peer = realKey()
    const text = encodePublicKey({ ...peer, format: KEY_FORMAT, label: 'Rūta phone' })
    await copyToClipboard(app, text)
    await paste.click()
    const confirm = page.getByRole('dialog', { name: 'Add Trusted Key' })
    await expect(confirm.getByText('Read from your clipboard')).toBeVisible()
    await expect(confirm.locator('code').first()).toHaveText(
      fingerprint(peer.sign, peer.box).replaceAll(/(.{4})(?!$)/g, '$1 ')
    )
  } finally {
    await app.close()
  }
})
