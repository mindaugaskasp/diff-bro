import { type Locator, expect } from '@playwright/test'

// Keys and pastes land on whatever holds focus, and Monaco's real input is a hidden
// textarea: a click on `.editor` alone can type into nothing (the Save as file ENOENT).
export async function focusEditor(host: Locator): Promise<void> {
  await host.locator('.editor').first().click()
  await expect(host.locator('.monaco-editor textarea.inputarea').first()).toBeFocused()
}

export async function typeInEditor(host: Locator, text: string): Promise<void> {
  await focusEditor(host)
  await host.page().keyboard.type(text)
}

export async function insertInEditor(host: Locator, text: string): Promise<void> {
  await focusEditor(host)
  await host.page().keyboard.insertText(text)
}
