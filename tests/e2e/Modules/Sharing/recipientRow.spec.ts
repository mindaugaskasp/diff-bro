import type { Locator } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  test,
  withoutLan
} from '../../Support/fixtures.ts'
import { inStores, seedLibrary } from '../../Support/dialogOpeners.ts'

const SHORT_NAME = 'Ben Okafor'
const LONG_NAME = 'Dr. Alexandra Konstantinopoulou-Whitfield of the Platform Reliability Group'
const LONG_NAME_WITH_MAIL = `${LONG_NAME} (research)`
const PEOPLE: readonly (readonly [string, string | null])[] = [
  [SHORT_NAME, null],
  [LONG_NAME, null],
  [LONG_NAME_WITH_MAIL, 'alexandra.konstantinopoulou-whitfield@research.example.org'],
  ['Chen Wei', 'chen@example.com']
]

function seedPeople(dir: string): void {
  const keys = PEOPLE.map(([label, email]) => ({
    fingerprint: randomBytes(16).toString('hex'),
    label,
    ...(email === null ? {} : { email }),
    sign: 'c2lnbg==',
    box: 'Ym94'
  }))
  writeFileSync(join(dir, 'trusted-keys.json'), JSON.stringify(keys))
}

async function withShareRows(use: (rows: Locator) => Promise<void>): Promise<void> {
  const dir = withoutLan(freshProfileDir())
  seedPeople(dir)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    const ids = await seedLibrary(page)
    await inStores(page, `st('share').shareEntry(a)`, ids.id)
    const rows = page.getByRole('dialog', { name: 'Share diff' }).locator('label.recipient')
    await expect(rows).toHaveCount(PEOPLE.length)
    await use(rows)
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

interface Span {
  readonly left: number
  readonly right: number
  readonly width: number
  readonly isCut: boolean
  readonly clip: string
}

interface RowBoxes {
  readonly row: Span
  readonly name: Span
  readonly mail: Span
}

const spanOf = (target: Locator): Promise<Span> =>
  target.evaluate((drawn) => {
    const edge = drawn.getBoundingClientRect()
    return {
      left: edge.left,
      right: edge.right,
      width: edge.width,
      isCut: drawn.scrollWidth > drawn.clientWidth,
      clip: getComputedStyle(drawn).overflowX
    }
  })

const boxesOf = async (row: Locator): Promise<RowBoxes> => ({
  row: await spanOf(row),
  name: await spanOf(row.locator('.rc-name')),
  mail: await spanOf(row.locator('.rc-mail'))
})

const rowOf = (rows: Locator, name: string): Locator =>
  rows.filter({ has: rows.page().getByText(name, { exact: true }) })

const HALF_PIXEL = 0.5

test('"No email" is whole beside a short name', async () => {
  await withShareRows(async (rows) => {
    const { row, mail } = await boxesOf(rowOf(rows, SHORT_NAME))
    expect(mail.right).toBeLessThanOrEqual(row.right + HALF_PIXEL)
    expect(mail.isCut).toBe(false)
    expect(mail.clip).toBe('visible')
  })
})

test('a long name gives way and "No email" stays whole', async () => {
  await withShareRows(async (rows) => {
    const short = await boxesOf(rowOf(rows, SHORT_NAME))
    const { row, name, mail } = await boxesOf(rowOf(rows, LONG_NAME))
    expect(mail.width).toBeGreaterThanOrEqual(short.mail.width - HALF_PIXEL)
    expect(mail.isCut).toBe(false)
    expect(mail.right).toBeLessThanOrEqual(row.right + HALF_PIXEL)
    expect(name.isCut).toBe(true)
    expect(name.right).toBeLessThanOrEqual(mail.left + HALF_PIXEL)
  })
})

test('a long address takes at most 40% of the row and the name the rest', async () => {
  await withShareRows(async (rows) => {
    const { row, name, mail } = await boxesOf(rowOf(rows, LONG_NAME_WITH_MAIL))
    expect(mail.width).toBeGreaterThan(row.width * 0.2)
    expect(mail.width).toBeLessThanOrEqual(row.width * 0.4 + HALF_PIXEL)
    expect(mail.isCut).toBe(true)
    expect(name.isCut).toBe(true)
    expect(name.width).toBeGreaterThan(mail.width)
    expect(mail.right).toBeLessThanOrEqual(row.right + HALF_PIXEL)
  })
})
