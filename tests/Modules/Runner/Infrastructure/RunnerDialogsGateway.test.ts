import { describe, expect, it } from 'vitest'
import { RunnerDialogsGateway } from '../../../../src/Modules/Runner/Infrastructure/RunnerDialogsGateway'

function dialogs(pressed: number): { gateway: RunnerDialogsGateway; shown: unknown[] } {
  const shown: unknown[] = []
  const gateway = new RunnerDialogsGateway(
    {
      choice: (caller, question): Promise<number> => {
        shown.push({ caller, ...question })
        return Promise.resolve(pressed)
      },
      pickedFile: (caller, title): Promise<string> => {
        shown.push({ caller, title })
        return Promise.resolve('/picked')
      }
    },
    (key, named) => (named ? `${key}:${Object.values(named).join(',')}` : key)
  )
  return { gateway, shown }
}

describe('RunnerDialogsGateway', () => {
  it('goes on only for the second button, and asks over the window that asked', async () => {
    const yes = dialogs(1)
    expect(await yes.gateway.isFirstRunConfirmed('window')).toBe(true)
    expect(yes.shown).toEqual([
      {
        caller: 'window',
        message: 'runner.confirmTitle',
        detail: 'runner.confirmDetail',
        buttons: ['common.cancel', 'runner.run']
      }
    ])
    for (const pressed of [0, 2, -1]) {
      expect(await dialogs(pressed).gateway.isEnableConfirmed('window', 'php')).toBe(false)
    }
  })

  it('names the language in its own words, and shows a typed path as it was typed', async () => {
    const { gateway, shown } = dialogs(1)
    await gateway.isEnableConfirmed('window', 'python')
    await gateway.isTypedPathConfirmed('window', { language: 'curl', path: '/x y/curl' })
    expect(await gateway.pickedProgram('window', 'php')).toBe('/picked')
    expect(shown).toMatchObject([
      {
        message: 'runner.enableTitle:language.python',
        buttons: ['common.cancel', 'runner.continue']
      },
      { message: 'runner.useTitle:language.curl', detail: 'runner.useDetail:/x y/curl' },
      { title: 'runner.pickTitle:language.php' }
    ])
  })
})
