import type { Page } from '@playwright/test'

// Two animation frames: whatever the last change scheduled has been laid out and painted.
export async function afterTwoFrames(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      })
  )
}
