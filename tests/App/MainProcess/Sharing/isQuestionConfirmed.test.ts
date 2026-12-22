import { beforeEach, describe, expect, it, vi } from 'vitest'

const world: { pressed: number; shown: unknown[][] } = vi.hoisted(() => ({ pressed: 0, shown: [] }))

vi.mock('electron', () => ({
  dialog: {
    showMessageBox: async (...shown: unknown[]): Promise<object> => {
      world.shown.push(shown)
      return Promise.resolve({ response: world.pressed })
    }
  }
}))
vi.mock('../../../../src/App/MainProcess/Locale/t', () => ({
  t: (key: string): string => `t:${key}`
}))

const { isQuestionConfirmed } =
  await import('../../../../src/App/MainProcess/Sharing/isQuestionConfirmed')

const QUESTION = { message: 'Trust this key?', detail: 'Ben\nabcd ef01', confirmLabel: 'Trust' }
const OPTIONS = {
  type: 'question',
  buttons: ['Trust', 't:common.cancel'],
  defaultId: 1,
  cancelId: 1,
  message: 'Trust this key?',
  detail: 'Ben\nabcd ef01'
}

beforeEach(() => {
  Object.assign(world, { pressed: 0, shown: [] })
})

describe('isQuestionConfirmed', () => {
  it('asks in a dialog of main’s own, with Cancel the button Enter presses', async () => {
    await expect(isQuestionConfirmed(QUESTION)).resolves.toBe(true)
    expect(world.shown).toEqual([[OPTIONS]])
  })

  it('takes Cancel, and a closed dialog, as no', async () => {
    world.pressed = 1
    await expect(isQuestionConfirmed(QUESTION)).resolves.toBe(false)
  })
})
