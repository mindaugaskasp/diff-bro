import { describe, expect, it } from 'vitest'
import { claudePortsOf } from '../../../../src/App/MainProcess/Claude/claudePortsOf'
import type { ClaudePorts } from '../../../../src/Modules/Claude/index'
import { idleLegacyMain } from '../Legacy/idleLegacyMain'

const QUESTION: Parameters<ClaudePorts['native']['choice']>[1] = {
  type: 'question',
  buttons: ['Connect', 'Cancel'],
  defaultId: 0,
  cancelId: 1,
  message: 'Connect?',
  detail: ''
}

function pressedFor(answer: unknown): Promise<number> {
  const legacy = idleLegacyMain()
  const ports = claudePortsOf({
    ...legacy,
    claude: { ...legacy.claude, showMessageBox: () => Promise.resolve(answer) }
  })
  return ports.native.choice('caller', QUESTION)
}

describe('claudePortsOf', () => {
  it('answers with the button the person pressed', async () => {
    await expect(pressedFor({ response: 0 })).resolves.toBe(0)
  })

  it('takes a dialog that names no button as the cancel', async () => {
    await expect(pressedFor({})).resolves.toBe(1)
    await expect(pressedFor({ response: 'Connect' })).resolves.toBe(1)
  })
})
