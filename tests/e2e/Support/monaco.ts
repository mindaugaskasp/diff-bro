import { type Locator, expect } from '@playwright/test'

// webContents.paste() lands on whatever holds focus at that moment, and Monaco's
// real input is a hidden textarea: waiting for it is the only sign a paste arrives.
// Not in Snippets/compare.spec.ts: its extra round trip broke that test's 30 s CI budget.
export async function focusEditor(dialog: Locator): Promise<void> {
  await dialog.locator('.editor').click()
  await expect(dialog.locator('.monaco-editor textarea.inputarea').first()).toBeFocused()
}
