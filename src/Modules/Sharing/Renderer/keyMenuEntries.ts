import { t } from '../../../Shared/Ui/Locale/t'
import type { RowMenuEntry } from '../../../Shared/Ui/Menu/RowMenuEntry'

const act = (...[action, labelKey, icon]: [string, string, string]): RowMenuEntry => ({
  kind: 'action',
  action,
  label: t(labelKey),
  icon
})

export function keyMenuEntries(): RowMenuEntry[] {
  return [
    act('rename', 'keyRowMenu.rename', 'edit'),
    act('email', 'keyRowMenu.editEmail', 'mail'),
    act('copy', 'keyRowMenu.copyFingerprint', 'copy'),
    { kind: 'separator' },
    {
      kind: 'action',
      action: 'remove',
      label: t('keyRowMenu.remove'),
      icon: 'trash',
      isDanger: true
    }
  ]
}
