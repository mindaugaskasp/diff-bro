import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, openViewMenu, setViewOption, test } from '../../Support/fixtures.ts'

// Structure-aware comparison: the two documents are compared as data, so key
// order and formatting stop counting and a change is reported where it happened.

interface JsonPair {
  readonly dir: string
  readonly left: string
  readonly right: string
}

const jsonFiles = (leftText: string, rightText: string): JsonPair => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-struct-'))
  const left = join(dir, 'left.json')
  const right = join(dir, 'right.json')
  writeFileSync(left, leftText)
  writeFileSync(right, rightText)
  return { dir, left, right }
}

async function openPair(
  ...[app, page, left, right]: [ElectronApplication, Page, string, string]
): Promise<void> {
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await expect(page.locator('.diff-container, .structure-diff').first()).toBeVisible()
}

test('reordered keys are a text diff but not a structural one', async ({ app, page }) => {
  const { dir, left, right } = jsonFiles(
    '{\n  "a": 1,\n  "b": 2\n}\n',
    '{\n  "b": 2,\n  "a": 1\n}\n'
  )
  try {
    await openPair(app, page, left, right)

    await expect(page.locator('.monaco-diff-editor')).toBeVisible()

    await setViewOption(page, 'Structure')

    await expect(page.locator('.structure-diff')).toBeVisible()
    await expect(page.getByText(/the same data/)).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a structural change is reported on its own key, with both values', async ({ app, page }) => {
  const { dir, left, right } = jsonFiles(
    '{"db":{"host":"a","port":5432},"gone":1}',
    '{"db":{"port":5432,"host":"b"},"fresh":2}'
  )
  try {
    await openPair(app, page, left, right)
    await setViewOption(page, 'Structure')

    const changed = page.locator('.sd-row.changed', { hasText: 'host' })
    await expect(changed).toBeVisible()
    await expect(changed).toContainText('"a"')
    await expect(changed).toContainText('"b"')

    await expect(page.locator('.sd-row.removed', { hasText: 'gone' })).toBeVisible()
    await expect(page.locator('.sd-row.added', { hasText: 'fresh' })).toBeVisible()
    // port is unchanged, so it is out of the way until asked for.
    await expect(page.locator('.sd-row', { hasText: 'port' })).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Show unchanged' }).check()
    await expect(page.locator('.sd-row', { hasText: 'port' })).toHaveCount(1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// It greys out rather than leaving, so the toggle row never re-flows; the reason's
// wording belongs to the toolbar view-menu spec.
test('the structure toggle keeps its slot when the two sides are not both structured', async ({
  page
}) => {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('just some prose')
  await page.getByPlaceholder('Paste or type the changed text').fill('some other prose')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()

  const panel = await openViewMenu(page)
  const toggle = panel.getByRole('checkbox', { name: 'Structure' })
  await expect(toggle).toBeVisible()
  await expect(toggle).toBeDisabled()
})

// The toolbar's +/− are Monaco's line counts; they once lingered over the
// structural view, showing two change totals for one comparison.
test('the line counts do not linger over the structural view', async ({ app, page }) => {
  const { dir, left, right } = jsonFiles('{"a":1,"b":2,"c":3}', '{"a":9,"b":2,"c":3}')
  try {
    await openPair(app, page, left, right)
    await expect(page.locator('.diff-viewer .status-band')).toBeVisible()

    await setViewOption(page, 'Structure')
    await expect(page.locator('.structure-diff')).toBeVisible()
    await expect(page.locator('.diff-viewer .status-band')).toHaveCount(0)
    await expect(page.locator('.status-band')).toContainText('1 changed')

    await setViewOption(page, 'Structure', false)
    await expect(page.locator('.diff-viewer .status-band')).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// role="row" with no cells is an invalid ARIA structure a screen reader cannot walk.
test('the structural view exposes a valid accessible structure', async ({ app, page }) => {
  const { dir, left, right } = jsonFiles('{"a":1}', '{"a":2}')
  try {
    await openPair(app, page, left, right)
    await setViewOption(page, 'Structure')
    await expect(page.locator('.structure-diff')).toBeVisible()

    const bad = await page.evaluate(
      () =>
        [...document.querySelectorAll('[role="row"]')].filter(
          (row) => !row.querySelector('[role="cell"], [role="gridcell"], [role="columnheader"]')
        ).length
    )
    expect(bad).toBe(0)
    await expect(page.getByRole('list', { name: /Structural differences/ })).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// The view routes the image export too, so the shutter must find something with no Monaco behind it.
test('a structural comparison can still be exported as an image', async ({ app, page }) => {
  const { dir, left, right } = jsonFiles('{"a":1}', '{"a":2}')
  try {
    await openPair(app, page, left, right)
    await setViewOption(page, 'Structure')
    await expect(page.locator('.structure-diff')).toBeVisible()

    await page.getByRole('button', { name: /Capture/ }).click()
    await expect(page.getByRole('dialog', { name: 'Export as image' })).toBeVisible()
    await expect(page.locator('.notice')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// YAML has no delimiters to sniff: the extension proposes the format and a parse confirms it.
test('two YAML files compare as data, not as re-indented lines', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-yaml-'))
  const left = join(dir, 'values.yaml')
  const right = join(dir, 'values.prod.yml')
  writeFileSync(left, 'replicas: 2\nimage:\n  repo: api\n  tag: v1\n')
  writeFileSync(right, 'image:\n    tag: v2\n    repo: api\nreplicas: 2\n')
  try {
    await openPair(app, page, left, right)
    await setViewOption(page, 'Structure')

    await expect(page.locator('.structure-diff')).toBeVisible()
    const changed = page.locator('.sd-row.changed', { hasText: 'tag' })
    await expect(changed).toContainText('v1')
    await expect(changed).toContainText('v2')
    await expect(page.locator('.status-band')).toContainText('1 changed')
    await expect(page.locator('.sd-row', { hasText: 'replicas' })).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
