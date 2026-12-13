import type { MenuItemConstructorOptions } from 'electron'
import { t } from '../Locale/t'

interface Help {
  readonly send: (action: string) => void
  readonly version: string
  readonly onReportIssue: () => void
}

const helpRows = ({ send, version, onReportIssue }: Help): MenuItemConstructorOptions[] => [
  // Where a future Check for Updates would open this tag's release.
  { label: `Diff Bro v${version}`, enabled: false },
  { type: 'separator' },
  {
    label: t('menu.help.shortcuts'),
    click: (): void => {
      send('shortcuts')
    }
  },
  {
    label: t('menu.help.tours'),
    click: (): void => {
      send('settings-tours')
    }
  },
  // The Settings pane that lists the diffbro subcommands.
  {
    label: t('menu.help.terminal'),
    click: (): void => {
      send('settings-cli')
    }
  },
  { type: 'separator' },
  { label: t('menu.help.reportIssue'), click: onReportIssue }
]

export function helpMenu(help: Help): MenuItemConstructorOptions {
  return { role: 'help', label: t('menu.help.title'), submenu: helpRows(help) }
}
