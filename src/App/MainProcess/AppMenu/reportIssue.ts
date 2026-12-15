import {
  BrowserWindow,
  type MessageBoxOptions,
  type MessageBoxReturnValue,
  app,
  dialog,
  shell
} from 'electron'
import { homedir } from 'node:os'
import { buildIssueUrl } from './buildIssueUrl'
import { ISSUE_ENDPOINT } from './issueEndpoint'
import { t } from '../Locale/t'

// Electron's dialog, which takes no parent as none.
interface Asking {
  showMessageBox(parent: unknown, options: MessageBoxOptions): Promise<MessageBoxReturnValue>
}

const OPEN = 1

function detailOf(url: string): string {
  const prefilled = new URL(url).searchParams.get('title')
  return [
    t('reportIssue.leavesApp', { url: ISSUE_ENDPOINT }),
    ...(prefilled === null ? [] : [t('reportIssue.prefilledTitle', { title: prefilled })]),
    t('reportIssue.youSubmit')
  ].join('')
}

// A sandbox exit (docs/standards.md, rule 7): the address is fixed and the
// title anonymised, and the person sees the prefill before it stops being
// local. Over the given window, else the focused one.
export async function reportIssue(window: unknown, title: unknown): Promise<'opened' | 'canceled'> {
  const url = buildIssueUrl({
    title,
    appVersion: app.getVersion(),
    platform: `${process.platform} ${process.arch}`,
    homeDir: homedir()
  })
  const asking: Asking = dialog
  const { response } = await asking.showMessageBox(window ?? BrowserWindow.getFocusedWindow(), {
    type: 'question',
    buttons: [t('common.cancel'), t('reportIssue.openInBrowser')],
    defaultId: OPEN,
    cancelId: 0,
    title: t('reportIssue.title'),
    message: t('reportIssue.message'),
    detail: detailOf(url)
  })
  if (response !== OPEN) return 'canceled'
  await shell.openExternal(url)
  return 'opened'
}
