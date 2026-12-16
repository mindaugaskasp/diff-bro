import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { chmodSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSettingsPage } from './fixtures.ts'

// A shell script that answers --version, and leaves a mark once it has been run.
export function fakeProgram(answer: string): { dir: string; file: string; hasRun: () => boolean } {
  const dir = mkdtempSync(join(tmpdir(), 'runner-fake-'))
  const file = join(dir, 'interpreter')
  const mark = join(dir, 'was-run')
  writeFileSync(file, `#!/bin/sh\ntouch "${mark}"\necho "${answer}"\n`)
  chmodSync(file, 0o755)
  return { dir, file, hasRun: () => existsSync(mark) }
}

export function rememberProgram(profileDir: string, languages: unknown): void {
  writeFileSync(join(profileDir, 'runners.json'), JSON.stringify({ languages }))
}

export const openLanguages = (page: Page): Promise<Locator> => openSettingsPage(page, 'Languages')

export const languageRow = (dialog: Locator, name: string): Locator =>
  dialog.locator('.lang-row', { hasText: name })

export const programField = (row: Locator): Locator =>
  row.getByRole('textbox', { name: 'Path to the program' })

export async function expectProgram(
  ...[row, path, version]: [Locator, string, string]
): Promise<void> {
  await expect(programField(row)).toHaveValue(path)
  await expect(row.locator('.lang-version')).toHaveText(version)
}

// Answers every confirm with `response`, and keeps what each one said.
export async function recordMessageBoxes(
  app: ElectronApplication,
  response: number
): Promise<void> {
  await app.evaluate(({ dialog }, pressed) => {
    const asked: unknown[] = []
    Reflect.set(globalThis, 'messageBoxes', asked)
    Object.assign(dialog, {
      showMessageBox: async (_window: unknown, options: unknown) => {
        asked.push(options)
        return Promise.resolve({ response: pressed })
      }
    })
  }, response)
}

export const messageBoxes = (app: ElectronApplication): Promise<unknown> =>
  app.evaluate((): unknown => Reflect.get(globalThis, 'messageBoxes'))

export async function failOpenDialog(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }) => {
    Object.assign(dialog, {
      showOpenDialog: async () => Promise.reject(new Error('the open dialog was not expected'))
    })
  })
}
