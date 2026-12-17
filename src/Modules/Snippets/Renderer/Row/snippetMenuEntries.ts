import { t } from '../../../../Shared/Ui/Locale/t'
import type { RowMenuEntry } from '../../../../Shared/Ui/Menu/RowMenuEntry'
import { languageOf } from '../../Domain/Language/languageOf'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { rowColorId } from '../../Domain/RowColor/rowColorId'
import { ROW_COLORS } from '../../Domain/RowColor/rowColors'
import { isSecret } from '../../Domain/Secret/isSecret'

interface Offers {
  // Sharing a snippet needs someone on the network to hand it to.
  readonly isShareOffered: boolean
}

const SEPARATOR: RowMenuEntry = { kind: 'separator' }

function actEntries(entry: SnippetEntry): RowMenuEntry[] {
  const isFavorite = entry.favorite === true
  const diagram: RowMenuEntry = {
    kind: 'action',
    action: 'diagram',
    label: t('rowMenu.viewDiagram'),
    icon: 'diagram'
  }
  return [
    { kind: 'action', action: 'copy', label: t('common.copy'), icon: 'copy' },
    {
      kind: 'action',
      action: 'favorite',
      label: t(isFavorite ? 'rowMenu.unfavorite' : 'rowMenu.favorite'),
      icon: isFavorite ? 'star-filled' : 'star'
    },
    ...(languageOf(entry) === 'mermaid' ? [diagram] : [])
  ]
}

// A secret snippet never leaves as a file or a share.
function handOnEntries(entry: SnippetEntry, { isShareOffered }: Offers): RowMenuEntry[] {
  const isDisabled = isSecret(entry)
  const share: RowMenuEntry = {
    kind: 'action',
    action: 'share',
    label: t('rowMenu.share'),
    icon: 'send',
    isDisabled
  }
  return [
    ...(isShareOffered ? [share] : []),
    { kind: 'action', action: 'export', label: t('rowMenu.exportAsFile'), icon: 'save', isDisabled }
  ]
}

function markEntries(entry: SnippetEntry): RowMenuEntry[] {
  const worn = rowColorId(entry.color)
  const colors = ROW_COLORS.map((color) => ({
    id: color.id,
    label: t(color.labelKey),
    hex: color.hex,
    isChecked: color.id === worn
  }))
  return [
    {
      kind: 'swatches',
      action: 'color',
      label: t('rowColor.menuLabel'),
      choices: [
        ...colors,
        { id: 'none', label: t('rowColor.none'), hex: null, isChecked: worn === null }
      ]
    },
    SEPARATOR,
    {
      kind: 'action',
      action: 'secret',
      label: t('rowColor.secret'),
      icon: 'lock',
      tip: t('rowColor.secretTip'),
      isChecked: isSecret(entry)
    }
  ]
}

export function snippetMenuEntries(entry: SnippetEntry, offers: Offers): RowMenuEntry[] {
  return [
    ...actEntries(entry),
    ...handOnEntries(entry, offers),
    SEPARATOR,
    ...markEntries(entry),
    SEPARATOR,
    {
      kind: 'action',
      action: 'delete',
      label: t('rowMenu.delete'),
      icon: 'trash',
      isDanger: true
    }
  ]
}
