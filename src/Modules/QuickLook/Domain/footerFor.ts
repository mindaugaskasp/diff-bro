import { type OpenFolds, enterHintKey } from './enterHintKey'
import type { FooterCrumb, FooterHint, FooterLine } from './FooterLine'
import { isInlineEditable } from './isInlineEditable'
import type { QuickLookRow } from './QuickLookRow'

type Row = Pick<QuickLookRow, 'kind' | 'isSecret' | 'lang' | 'groupKey'>

export interface FooterState extends OpenFolds {
  readonly mode: 'list' | 'tool' | 'compose'
  readonly row: Row | null
  readonly toolGroupKey?: string
  readonly copied?: { readonly name: string } | 'refused' | null
  readonly rowCount?: number
}

const COPY: FooterHint = { key: 'modC', labelKey: 'quickLookFooter.copy' }
const OPEN_IN_APP: FooterHint = { key: 'modEnter', labelKey: 'quickLookFooter.openInApp' }
const MODE_HINTS: Readonly<Record<'tool' | 'compose', readonly FooterHint[]>> = {
  tool: [
    { key: 'modEnter', labelKey: 'quickLookFooter.copyAndClose' },
    { key: 'modS', labelKey: 'quickLookFooter.saveAsSnippet' }
  ],
  compose: [{ key: 'modS', labelKey: 'common.save' }, OPEN_IN_APP]
}

function snippetCrumb(row: Row): FooterCrumb {
  if (row.isSecret === true) return { key: 'quickLookFooter.secret' }
  if (row.lang === 'claude') return { key: 'quickLookFooter.claudePrompt' }
  return { key: 'quickLookFooter.snippet', lang: row.lang ?? '' }
}

const CRUMBS: Partial<Record<QuickLookRow['kind'], (row: Row) => FooterCrumb>> = {
  snippet: snippetCrumb,
  command: (row) => ({ key: 'quickLookFooter.tool', groupKey: row.groupKey ?? '' }),
  tools: () => ({ key: 'quickLookFooter.tools' }),
  library: () => ({ key: 'quickLookFooter.library' }),
  create: () => ({ key: 'quickLookSearch.newSnippet' })
}

function rowHints(row: Row, folds: OpenFolds): FooterHint[] {
  const enter = enterHintKey(row, folds)
  if (enter === null) return []
  const primary: FooterHint = { key: 'enter', labelKey: enter }
  if (row.kind !== 'snippet') return [primary]
  return isInlineEditable(row) ? [primary, COPY, OPEN_IN_APP] : [primary, COPY]
}

function rowCrumb(state: FooterState): FooterCrumb | null {
  const row = state.row
  if (row === null) return null
  if (row.kind === 'create' && state.rowCount === 1) return { key: 'quickLook.noMatch' }
  return CRUMBS[row.kind]?.(row) ?? null
}

function copyCrumb(copied: FooterState['copied']): FooterCrumb | null {
  if (copied === 'refused') return { key: 'quickLookFooter.copyRefused' }
  return copied ? { key: 'quickLookFooter.copied', name: copied.name } : null
}

const groupCrumb = (groupKey: string | undefined): FooterCrumb | null =>
  groupKey ? { key: groupKey } : null

const BY_MODE: Readonly<Record<FooterState['mode'], (state: FooterState) => FooterLine>> = {
  list: (state) => ({
    crumb: copyCrumb(state.copied) ?? rowCrumb(state),
    hints: state.row ? rowHints(state.row, state) : []
  }),
  tool: (state) => ({
    crumb: copyCrumb(state.copied) ?? groupCrumb(state.toolGroupKey),
    hints: MODE_HINTS.tool
  }),
  compose: () => ({ crumb: null, hints: MODE_HINTS.compose })
}

export function footerFor(state: FooterState): FooterLine {
  return BY_MODE[state.mode](state)
}
