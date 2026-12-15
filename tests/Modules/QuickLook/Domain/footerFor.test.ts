import { describe, expect, it } from 'vitest'
import { type FooterState, footerFor } from '../../../../src/Modules/QuickLook/Domain/footerFor'

const overRows = (
  row: FooterState['row'],
  over: Partial<FooterState> = {}
): ReturnType<typeof footerFor> => footerFor({ mode: 'list', row, isToolsOpen: false, ...over })
const keys = (line: ReturnType<typeof footerFor>): string[] =>
  line.hints.map((hint) => `${hint.key} ${hint.labelKey}`)

describe('the footer over a list', () => {
  it('offers Edit, Copy and Open in Diff Bro on a snippet the launcher can edit', () => {
    const line = overRows({ kind: 'snippet', lang: 'sql' })
    expect(line.crumb).toEqual({ key: 'quickLookFooter.snippet', lang: 'sql' })
    expect(keys(line)).toEqual([
      'enter quickLookResults.enter.edit',
      'modC quickLookFooter.copy',
      'modEnter quickLookFooter.openInApp'
    ])
  })

  it('says where Enter goes on a secret, a prompt or a diagram, and still copies', () => {
    const secret = overRows({ kind: 'snippet', isSecret: true, lang: 'sql' })
    expect(secret.crumb).toEqual({ key: 'quickLookFooter.secret' })
    expect(keys(secret)).toEqual(['enter quickLookFooter.openInApp', 'modC quickLookFooter.copy'])
    expect(overRows({ kind: 'snippet', lang: 'claude' }).crumb).toEqual({
      key: 'quickLookFooter.claudePrompt'
    })
    expect(overRows({ kind: 'snippet', lang: 'mermaid' }).crumb).toEqual({
      key: 'quickLookFooter.snippet',
      lang: 'mermaid'
    })
    expect(overRows({ kind: 'snippet' }).crumb).toEqual({
      key: 'quickLookFooter.snippet',
      lang: ''
    })
  })

  it('offers no Copy on a tool, a fold or the row that creates', () => {
    expect(overRows({ kind: 'command', groupKey: 'toolGroups.format' })).toEqual({
      crumb: { key: 'quickLookFooter.tool', groupKey: 'toolGroups.format' },
      hints: [{ key: 'enter', labelKey: 'quickLookResults.enter.open' }]
    })
    expect(overRows({ kind: 'command' }).crumb).toEqual({
      key: 'quickLookFooter.tool',
      groupKey: ''
    })
    expect(keys(overRows({ kind: 'tools' }, { isToolsOpen: true }))).toEqual([
      'enter quickLookResults.enter.hide'
    ])
    expect(overRows({ kind: 'library' }).crumb).toEqual({ key: 'quickLookFooter.library' })
    expect(keys(overRows({ kind: 'library' }, { isLibraryOpen: true }))).toEqual([
      'enter quickLookResults.enter.hide'
    ])
    expect(overRows({ kind: 'tools' }).crumb).toEqual({ key: 'quickLookFooter.tools' })
    expect(overRows({ kind: 'create' })).toEqual({
      crumb: { key: 'quickLookSearch.newSnippet' },
      hints: [{ key: 'enter', labelKey: 'quickLookResults.enter.create' }]
    })
  })

  it('is empty with nothing selected, or a label', () => {
    expect(overRows(null)).toEqual({ crumb: null, hints: [] })
    expect(overRows({ kind: 'label' })).toEqual({ crumb: null, hints: [] })
  })

  it('names what was copied, or that the copy was refused, in place of the row', () => {
    const row = { kind: 'snippet' as const, lang: 'sql' }
    expect(overRows(row, { copied: { name: 'Replica' } }).crumb).toEqual({
      key: 'quickLookFooter.copied',
      name: 'Replica'
    })
    expect(overRows(row, { copied: 'refused' }).crumb).toEqual({
      key: 'quickLookFooter.copyRefused'
    })
  })
})

describe('the footer of a tool and of the compose sheet', () => {
  it('copies and closes, or keeps, a tool result, under the tool group', () => {
    const line = footerFor({ mode: 'tool', row: null, isToolsOpen: false, toolGroupKey: 'g' })
    expect(line.crumb).toEqual({ key: 'g' })
    expect(keys(line)).toEqual([
      'modEnter quickLookFooter.copyAndClose',
      'modS quickLookFooter.saveAsSnippet'
    ])
    expect(footerFor({ mode: 'tool', row: null, isToolsOpen: false }).crumb).toBeNull()
    expect(
      footerFor({ mode: 'tool', row: null, isToolsOpen: false, copied: { name: 'x' } }).crumb
    ).toEqual({ key: 'quickLookFooter.copied', name: 'x' })
  })

  it('saves or opens a draft', () => {
    expect(keys(footerFor({ mode: 'compose', row: null, isToolsOpen: false }))).toEqual([
      'modS common.save',
      'modEnter quickLookFooter.openInApp'
    ])
  })
})

describe('the footer when nothing matched', () => {
  it('says No match over the row that creates, and New snippet beside other rows', () => {
    const create = { kind: 'create' as const }
    expect(overRows(create, { rowCount: 1 }).crumb).toEqual({ key: 'quickLook.noMatch' })
    expect(overRows(create, { rowCount: 3 }).crumb).toEqual({ key: 'quickLookSearch.newSnippet' })
  })
})
