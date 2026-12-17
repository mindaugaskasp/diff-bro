import { t } from '../../../Shared/Ui/Locale/t'
import type { RowMenuEntry } from '../../../Shared/Ui/Menu/RowMenuEntry'

interface Listed {
  readonly ['favorite']: boolean
  readonly from: string | null
  readonly format: string | null
}

const act = (...[action, labelKey, icon]: [string, string, string]): RowMenuEntry => ({
  kind: 'action',
  action,
  label: t(labelKey),
  icon
})

// A received diff is not yours to share, and a spreadsheet has no picture to export.
export function savedDiffMenuEntries(entry: Listed): RowMenuEntry[] {
  const isOwn = entry.from === null
  return [
    entry.favorite
      ? act('favorite', 'rowMenu.unfavorite', 'star-filled')
      : act('favorite', 'rowMenu.favorite', 'star'),
    ...(isOwn ? [act('share', 'rowMenu.share', 'share')] : []),
    act('retag', 'rowMenu.editTags', 'tag'),
    ...(entry.format === 'excel' ? [] : [act('image', 'rowMenu.exportAsImage', 'image')]),
    ...(isOwn ? [act('reveal', 'rowMenu.showInFolder', 'folder')] : []),
    { kind: 'separator' },
    { kind: 'action', action: 'delete', label: t('rowMenu.delete'), icon: 'trash', isDanger: true }
  ]
}
