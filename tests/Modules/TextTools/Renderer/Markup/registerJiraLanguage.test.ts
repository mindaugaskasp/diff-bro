import { describe, expect, it } from 'vitest'
import {
  type MonacoApi,
  registerJiraLanguage
} from '../../../../../src/Modules/TextTools/Renderer/Markup/registerJiraLanguage'

function monacoKnowing(ids: string[]): { monaco: MonacoApi; calls: string[] } {
  const calls: string[] = []
  const knownLanguages = (): { id: string }[] => ids.map((id) => ({ id }))
  const monaco: MonacoApi = {
    languages: {
      getLanguages: knownLanguages,
      register: ({ id }) => {
        calls.push(`register ${id}`)
      },
      setLanguageConfiguration: (id) => {
        calls.push(`configure ${id}`)
      },
      setMonarchTokensProvider: (id) => {
        calls.push(`tokens ${id}`)
      }
    }
  }
  return { monaco, calls }
}

describe('registerJiraLanguage', () => {
  it('registers jira with its brackets and its tokenizer', () => {
    const { monaco, calls } = monacoKnowing(['json'])
    registerJiraLanguage(monaco)
    expect(calls).toEqual(['register jira', 'configure jira', 'tokens jira'])
  })

  it('leaves Monaco alone when jira is already known', () => {
    const { monaco, calls } = monacoKnowing(['jira'])
    registerJiraLanguage(monaco)
    expect(calls).toEqual([])
  })
})
