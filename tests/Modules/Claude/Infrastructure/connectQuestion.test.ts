import { describe, expect, it } from 'vitest'
import {
  type NativeQuestion,
  connectQuestion
} from '../../../../src/Modules/Claude/Infrastructure/connectQuestion'

const SETUP = { command: '/app', args: ['mcp'], cli: 'claude mcp add diffbro', desktopJson: '{}' }

function askingWith(pressed: number): { asked: unknown[]; native: NativeQuestion } {
  const asked: unknown[] = []
  return {
    asked,
    native: {
      choice: (caller, question): Promise<number> => {
        asked.push({ caller, question })
        return Promise.resolve(pressed)
      }
    }
  }
}

const translate = (key: string): string => `t:${key}`

describe('connectQuestion', () => {
  it('shows Claude Code the command it will run, and goes on only on Connect', async () => {
    const { asked, native } = askingWith(0)
    expect(await connectQuestion(native, translate)('window', 'code', SETUP)).toBe(true)
    expect(asked).toEqual([
      {
        caller: 'window',
        question: {
          type: 'question',
          buttons: ['t:dialog.connect', 't:common.cancel'],
          defaultId: 0,
          cancelId: 1,
          message: 't:dialog.connectClaudeCode',
          detail: 'claude mcp add diffbro'
        }
      }
    ])
  })

  it('tells Claude Desktop what changes in its settings, and stops on Cancel', async () => {
    const { asked, native } = askingWith(1)
    expect(await connectQuestion(native, translate)('window', 'desktop', SETUP)).toBe(false)
    expect(asked).toMatchObject([
      {
        question: {
          message: 't:dialog.connectClaudeDesktop',
          detail: 't:dialog.connectClaudeDesktopDetail'
        }
      }
    ])
  })
})
