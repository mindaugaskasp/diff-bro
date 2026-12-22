import type { Locator, Page } from '@playwright/test'

export const keyRowMenu = (page: Page): Locator => page.getByRole('menu', { name: 'Row actions' })

export async function pickKeyAction(page: Page, row: Locator, name: string): Promise<void> {
  await row.click({ button: 'right' })
  await keyRowMenu(page).getByRole('menuitem', { name, exact: true }).click()
}
