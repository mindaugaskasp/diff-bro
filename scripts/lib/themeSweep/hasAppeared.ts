import type { Locator } from '@playwright/test'

export const hasAppeared = (locator: Locator, timeout: number): Promise<boolean> =>
  locator.waitFor({ timeout }).then(
    () => true,
    () => false
  )
