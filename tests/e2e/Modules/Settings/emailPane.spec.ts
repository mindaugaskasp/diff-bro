import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'

test('the Email pane is titled Email, with its placeholders in a note under Subject', async ({
  page
}) => {
  const dialog = await openSettingsPage(page, 'Email')
  const pane = dialog.locator('.email-settings')
  await expect(pane.getByRole('heading').first()).toHaveText('Email')
  await expect(pane.getByRole('heading', { name: 'New message' })).toHaveCount(0)

  const note = pane.locator('.field + .setting-note').first()
  await expect(pane.locator('.field + .setting-note').last()).toHaveText(
    'Prefilled into the message body.'
  )
  await expect(note).toHaveText('{name} and {expires} are filled in from the diff.')
  await expect(note.locator('code')).toHaveText(['{name}', '{expires}'])
  await expect(pane.locator('.hint')).toHaveCount(0)

  const [subject, noteBox, body] = await Promise.all([
    pane.getByRole('textbox').first().boundingBox(),
    note.boundingBox(),
    pane.locator('textarea').boundingBox()
  ])
  if (subject === null || noteBox === null || body === null)
    throw new Error('the pane is not drawn')
  expect(noteBox.y).toBeGreaterThanOrEqual(subject.y + subject.height)
  expect(noteBox.y + noteBox.height).toBeLessThanOrEqual(body.y)
  expect(Math.abs(noteBox.x - subject.x)).toBeLessThanOrEqual(1)
})
