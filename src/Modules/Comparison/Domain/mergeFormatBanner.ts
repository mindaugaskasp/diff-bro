export interface FormatHint {
  readonly kind: 'json' | 'xml'
  readonly isValid: boolean
  readonly line?: number | undefined
  readonly column?: number | undefined
  readonly error?: string | undefined
}

export interface FormatBanner {
  readonly message: string
  // Nothing here can be formatted: it is shown as a fault.
  readonly isInvalid: boolean
  readonly canFormatBoth: boolean
  readonly formatSide: 'left' | 'right' | null
  readonly formatLabel: string
  readonly dismissSides: ('left' | 'right')[]
}

type Translate = (key: string, named?: Readonly<Record<string, unknown>>) => string

interface Shown {
  readonly side: 'left' | 'right'
  readonly labelKey: string
  readonly hint: FormatHint
}

const kindLabel = (hint: FormatHint): string => (hint.kind === 'json' ? 'JSON' : 'XML')

function faultClause(shown: Shown, translate: Translate): string {
  const { line, column, error } = shown.hint
  const where =
    line === undefined || line === 0 ? '' : translate('formatBanner.atLine', { line, col: column })
  const why = error === undefined || error === '' ? '' : `: ${error}`
  const named = { side: translate(shown.labelKey), kind: kindLabel(shown.hint), where, why }
  return translate('formatBanner.doesNotParse', named)
}

function clauseOf(shown: Shown, translate: Translate): string {
  if (!shown.hint.isValid) return faultClause(shown, translate)
  const named = { side: translate(shown.labelKey), kind: kindLabel(shown.hint) }
  return translate('formatBanner.looksLike', named)
}

function bothMessage(valid: readonly Shown[], translate: Translate): string {
  const [first, second] = valid
  if (!first || first.hint.kind !== second?.hint.kind) {
    return translate('diffNotices.bothSidesLookLikeStructured')
  }
  return translate('diffNotices.bothSidesLookLike', { kind: kindLabel(first.hint) })
}

// The one side that can be formatted, where the other is shown beside it,
// is named on the button.
function labelOf(
  ...[shown, valid, translate]: [readonly Shown[], readonly Shown[], Translate]
): string {
  const [only] = valid
  if (!only || valid.length !== 1 || shown.length !== 2) return translate('formatBanner.format')
  return translate('formatBanner.formatSide', { side: translate(only.labelKey) })
}

function shownSides(left: FormatHint | null, right: FormatHint | null): Shown[] {
  const sides: (Shown | null)[] = [
    left && { side: 'left', labelKey: 'common.left', hint: left },
    right && { side: 'right', labelKey: 'common.right', hint: right }
  ]
  return sides.flatMap((side) => side ?? [])
}

function soleSide(valid: readonly Shown[]): 'left' | 'right' | null {
  const [only, other] = valid
  return only && !other ? only.side : null
}

// The hints of the two sides as one banner, or null where neither side
// has one. The translator is handed in: a text resolved here would keep
// the language the app started in.
export function mergeFormatBanner(
  ...[left, right, translate]: [FormatHint | null, FormatHint | null, Translate]
): FormatBanner | null {
  const shown = shownSides(left, right)
  if (shown.length === 0) return null
  const valid = shown.filter((one) => one.hint.isValid)
  const clauses = shown.map((one) => clauseOf(one, translate)).join(' · ')
  return {
    message: valid.length === 2 ? bothMessage(valid, translate) : clauses,
    isInvalid: valid.length === 0,
    canFormatBoth: valid.length === 2,
    formatSide: soleSide(valid),
    formatLabel: labelOf(shown, valid, translate),
    dismissSides: shown.map((one) => one.side)
  }
}
