import { DIM, SEPARATOR, TEXT } from './floors.ts'
import { lockfileText } from './lockfileText.ts'
import { openConflictList, openMerge } from './mergeLaunch.ts'
import { clearComparison, enterPasteMode } from './pageSteps.ts'
import type { Surface } from './Surface.ts'

const updateNotice: Surface = {
  name: 'update-notice',
  open: async (page, { app }) => {
    await app.evaluate((electron) => {
      for (const win of electron.BrowserWindow.getAllWindows())
        win.webContents.send('app:updated', '9.9.9')
    })
    await page.locator('.update-notice').waitFor()
  },
  close: async (page) => {
    await page.getByRole('button', { name: 'Dismiss the update notice' }).click()
    await page.locator('.update-notice').waitFor({ state: 'detached' })
  },
  probes: {
    message: ['.update-notice .un-text', TEXT],
    restart: ['.update-notice .btn', TEXT],
    icon: ['.update-notice .un-icon', DIM, 'text'],
    keyline: ['.update-notice', SEPARATOR, 'border']
  }
}

// Each status ink is a word, so each answers to the reading floor, not the --dg-* 3:1.
const conflictList: Surface = {
  name: 'conflict-list',
  open: (page, { profileDir }) => openConflictList(page, profileDir),
  // Cancelling the whole merge resets the list's put-away state for the next theme.
  close: async (page) => {
    await page.getByTestId('conflicts-close').click()
    await page.getByTestId('conflicts-dialog').waitFor({ state: 'detached' })
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.locator('.merge-view').waitFor({ state: 'detached' })
  },
  probes: {
    'file name': ['.cf-row.open .cf-name', TEXT],
    directory: ['.cf-row.open .cf-dir', TEXT],
    'still to answer': ['.cf-row.open .cf-state', TEXT],
    answered: ['.cf-row.done .cf-state', TEXT],
    'cannot be opened': ['.cf-row.blocked .cf-state', TEXT],
    'files and progress': ['.cf-tally', TEXT]
  }
}

// The chrome only: the pane tints are --dg-* decorations checkThemeDepth already holds.
const mergeView: Surface = {
  name: 'merge-view',
  open: (page, { profileDir }) => openMerge(page, profileDir),
  close: async (page) => {
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.locator('.merge-view').waitFor({ state: 'detached' })
  },
  probes: {
    'pane label': ['.merge-pane.result .merge-head', TEXT],
    'branch name': ['.merge-rev', TEXT],
    'conflicts left': ['.merge-count', TEXT],
    'file name': ['.merge-file', TEXT],
    "result pane's own head": ['.merge-pane.result .merge-hint', TEXT],
    'take, this conflict': ['[data-testid="merge-take-ours"]', TEXT],
    'take, every conflict': ['[data-testid="merge-all-ours"]', TEXT]
  }
}

const pasteHead: Surface = {
  name: 'paste-head',
  open: async (page) => {
    await enterPasteMode(page)
    await page.locator('.paste .pane-head .btn').first().waitFor()
  },
  close: async (page) => {
    await page.locator('.paste .actions').getByRole('button', { name: 'Cancel' }).click()
    await page.locator('.paste').waitFor({ state: 'detached' })
  },
  probes: {
    'load file': ['.paste .pane-head .btn', TEXT],
    'load file, hovered': ['.paste .pane-head .btn', TEXT, 'text', 'hover']
  }
}

// Through paste mode, because a lockfile is recognised by its name and paste lets a side be named.
const depsDiff: Surface = {
  name: 'deps-diff',
  open: async (page) => {
    await enterPasteMode(page)
    const names = page.getByPlaceholder('Name this side')
    await names.first().fill('package-lock.json')
    await names.nth(1).fill('package-lock.json')
    await page.getByPlaceholder('Paste or type the original text').fill(lockfileText('3.4.21'))
    await page.getByPlaceholder('Paste or type the changed text').fill(lockfileText('3.5.13'))
    await page.getByRole('button', { name: 'Compare', exact: true }).click()
    await page.locator('.deps-row').first().waitFor()
  },
  close: clearComparison,
  probes: {
    'package name': ['.deps-name', TEXT],
    'old version': ['.deps-move .del', TEXT],
    'new version': ['.deps-move .add', TEXT],
    'asked-for tag': ['.deps-tag', DIM]
  }
}

export const MERGE_SURFACES: readonly Surface[] = [
  updateNotice,
  conflictList,
  mergeView,
  pasteHead,
  depsDiff
]
