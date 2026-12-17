import { describe, expect, it } from 'vitest'
import { createTranslator } from '../../../../../src/Shared/I18n/createTranslator'
import { toolAliases } from '../../../../../src/Modules/TextTools/Domain/ToolRegistry/toolAliases'
import { TOOLS } from '../../../../../src/Modules/TextTools/Domain/ToolRegistry/tools'

const translate = createTranslator('en')

describe('toolAliases', () => {
  it('gives the longer names a search still finds a tool by', () => {
    const aliased = TOOLS.flatMap((tool) =>
      toolAliases(tool, translate).map((alias) => [tool.id, alias])
    )
    expect(aliased).toEqual([
      ['jwt', 'JWT Decode'],
      ['epoch', 'Epoch / Date'],
      ['url', 'URL Encode / Decode'],
      ['hash', 'Checksum / Hash'],
      ['regex', 'Regex Tester'],
      ['crypt', 'Encrypt / Decrypt']
    ])
  })

  it('gives none for a tool whose name is its only one', () => {
    expect(toolAliases({}, translate)).toEqual([])
  })
})
