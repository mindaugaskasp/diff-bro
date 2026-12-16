import { expect, test } from '../../../Support/fixtures.ts'

test('a form control with no font rule of its own takes the app typeface', async ({ page }) => {
  const families = await page.evaluate(() => {
    const host = document.querySelector('#app')
    if (host === null) throw new Error('no app root')
    const controls = ['button', 'input', 'select', 'textarea'].map((tag) =>
      host.appendChild(document.createElement(tag))
    )
    const read = controls.map((control) => getComputedStyle(control).fontFamily)
    for (const control of controls) control.remove()
    return { app: getComputedStyle(host).fontFamily, controls: read }
  })
  expect(families.controls).toEqual([families.app, families.app, families.app, families.app])
})
