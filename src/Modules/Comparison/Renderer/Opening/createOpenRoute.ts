import { fileNameOf } from '../../../../Shared/Kernel/fileNameOf'
import { t } from '../../../../Shared/Ui/Locale/t'
import { openedFileDraft } from '../../Domain/Opening/openedFileDraft'
import { openWithTarget } from '../../Domain/Opening/openWithTarget'
import type { LoadedSide } from '../ComparisonStore/ComparisonState'
import type { OpenRoutePorts } from './OpenRoutePorts'

export interface OpenRoute {
  // The file picker, then the same route as a file opened from outside.
  openFileAsSnippet: () => Promise<void>
  // One file becomes an unsaved snippet tab; several opened together
  // compare.
  openFromCli: (files: readonly string[] | null | undefined) => Promise<void>
}

type TextFile = LoadedSide & { readonly path: string; readonly content: string }

const sayCouldNotOpen = (ports: OpenRoutePorts, path: string): void => {
  ports.comparison().showNotice(t('diffNotices.couldNotOpen', { name: fileNameOf(path) }))
}

async function readOrSay(ports: OpenRoutePorts, path: string): Promise<LoadedSide | null> {
  try {
    return await ports.files.read(path, false)
  } catch {
    sayCouldNotOpen(ports, path)
    return null
  }
}

// Whether every tab is in use: the file is added to what the refusal
// covers.
function isBlocked(ports: OpenRoutePorts, path: string): boolean {
  if (ports.tabs.canHost()) return false
  const blockedFiles = [...ports.comparison().blockedFiles, path]
  ports.comparison().blockFiles(blockedFiles, ports.tabsFullMessage(blockedFiles))
  return true
}

// Whether there is a tab for the file: one this route opened and has not
// filled, or a new one. An empty comparison is already the tab it wants.
function isTabReady(ports: OpenRoutePorts, path: string, isNewTab: boolean): boolean {
  if (!isNewTab) return true
  const store = ports.comparison()
  const isTaken = store.left !== null || store.right !== null
  if (isTaken && isBlocked(ports, path)) return false
  if (isTaken) ports.tabs.newTab()
  ports.tabs.markOpenWith()
  return true
}

// A file onto the comparison: the left, then the right, then a new tab.
async function place(
  ...[ports, path, read]: [OpenRoutePorts, string, Promise<LoadedSide | null>]
): Promise<void> {
  const store = ports.comparison()
  const tab = {
    isOpenWithTab: ports.tabs.isOpenWithTab(),
    hasLeft: store.left !== null,
    hasRight: store.right !== null
  }
  const target = openWithTarget(tab)
  if (isTabReady(ports, path, target.isNewTab)) ports.comparison().receive(target.side, await read)
}

async function compareWithOpened(
  ...[ports, openedPath, file]: [OpenRoutePorts, string, TextFile]
): Promise<void> {
  if (isBlocked(ports, file.path)) return
  const first = await readOrSay(ports, openedPath)
  ports.tabs.newTab()
  ports.comparison().receive('left', first)
  ports.comparison().receive('right', file)
}

// Plain text that main served whole: anything else is the comparison's to
// show, or to say why not.
function textFileOf(file: LoadedSide): TextFile | null {
  const { path, content, kind } = file
  const isText = typeof content === 'string' && (kind === undefined || kind === '')
  return isText && typeof path === 'string' ? { ...file, path, content } : null
}

async function openText(ports: OpenRoutePorts, file: TextFile): Promise<void> {
  const previous = ports.tabs.openedFile()
  const choice = previous ? await ports.ask({ previous: previous.name, next: file.name }) : 'tab'
  if (previous && choice === 'compare') return compareWithOpened(ports, previous.path, file)
  ports.tabs.openSnippet(openedFileDraft(file, ports.offeredLanguages), file.name)
}

async function openRead(ports: OpenRoutePorts, file: LoadedSide | null): Promise<void> {
  if (!file) return
  const text = textFileOf(file)
  if (text) return openText(ports, text)
  return place(ports, typeof file.path === 'string' ? file.path : '', Promise.resolve(file))
}

// The route of files opened from outside. The system sends one event a
// file, back to back, and each read takes time: unqueued, two files that
// should compare would each ask where they go before either has landed,
// and take two tabs.
export function createOpenRoute(ports: OpenRoutePorts): OpenRoute {
  let queue = Promise.resolve()
  const enqueue = async (open: () => Promise<void>, path: string | null): Promise<void> => {
    queue = queue.then(open).catch(() => {
      if (path !== null) sayCouldNotOpen(ports, path)
    })
    return queue
  }
  const openOne = async (path: string): Promise<void> =>
    openRead(ports, await readOrSay(ports, path))
  return {
    openFileAsSnippet: async () =>
      enqueue(async () => openRead(ports, await ports.files.pick('snippet')), null),
    openFromCli: async (files): Promise<void> => {
      const paths = files ?? []
      const open =
        paths.length === 1
          ? openOne
          : async (path: string): Promise<void> => place(ports, path, readOrSay(ports, path))
      for (const path of paths) void enqueue(async () => open(path), path)
      return queue
    }
  }
}
