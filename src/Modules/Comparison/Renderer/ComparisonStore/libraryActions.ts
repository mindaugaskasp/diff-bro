import { t } from '../../../../Shared/Ui/Locale/t'
import { recordOf } from '../../Domain/Record/recordOf'
import type { ComparisonStorePorts } from './ComparisonPorts'
import type { LoadedSide } from './ComparisonState'
import type { ComparisonSelf, LibraryActions } from './ComparisonStore'

type Snippets = Pick<LibraryActions, 'importSnippets' | 'dropSnippets' | 'saveClipboardSnippet'>
type Launcher = Pick<LibraryActions, 'openFromQuickLook'>

const IMPORT_FAULTS: ReadonlyMap<string, string> = new Map([
  ['too-large', 'diffNotices.thatFileIsTooLarge']
])

// Snippets as sides to compare, or 'secret' where one of them is hidden.
async function sourcesOf(
  ports: ComparisonStorePorts,
  ids: readonly string[]
): Promise<LoadedSide[] | 'secret'> {
  const found = await Promise.all(ids.map(async (id) => ports.library.sourceOf(id)))
  if (found.includes('secret')) return 'secret'
  return found.filter((source) => source !== null && source !== 'secret')
}

function importActions(
  ports: ComparisonStorePorts
): Pick<Snippets, 'importSnippets'> & ThisType<ComparisonSelf> {
  return {
    async importSnippets(): Promise<void> {
      const told = await ports.library.importFromFile()
      if (!told.ok && told.error === 'cancelled') return
      if (!told.ok) {
        this.showNotice(t(IMPORT_FAULTS.get(told.error) ?? 'diffNotices.couldNotReadThatFile'))
        return
      }
      this.showNotice(
        told.value === 0
          ? t('diffNotices.noSnippetsFoundToImport')
          : t('diffNotices.importedSnippets', told.value)
      )
    }
  }
}

function snippetActions(
  ports: ComparisonStorePorts
): Omit<Snippets, 'importSnippets'> & ThisType<ComparisonSelf> {
  return {
    // By id alone: the content is read here, so a drag never carries a
    // body. They go through the same door as dropped files, with its prompt.
    async dropSnippets(ids, targetSide = null): Promise<void> {
      const sources = await sourcesOf(ports, ids)
      if (sources === 'secret') {
        this.showNotice(t('diffNotices.hiddenSnippetsCanTBe'))
        return
      }
      if (sources.length > 0) await this.dropFiles(sources, targetSide)
    },
    async saveClipboardSnippet(text): Promise<void> {
      const content = typeof text === 'string' ? text : ''
      if (content.trim() === '') {
        this.showNotice(t('diffNotices.theClipboardIsEmpty'))
        return
      }
      await ports.library.keepClipboard(content, ports.semantics.detectLanguage(content))
    }
  }
}

function launcherActions(ports: ComparisonStorePorts): Launcher & ThisType<ComparisonSelf> {
  return {
    // What the launcher picked: this window does the opening it stays out
    // of.
    async openFromQuickLook(payload): Promise<void> {
      const { kind, id } = recordOf(payload)
      if (typeof id !== 'string' || id === '') return
      if (kind === 'snippet') {
        ports.library.openSnippet(id)
        return
      }
      const saved = await ports.library.savedDiff(id)
      if (saved) this.restore(saved)
    }
  }
}

export function libraryActions(
  ports: ComparisonStorePorts
): LibraryActions & ThisType<ComparisonSelf> {
  return { ...importActions(ports), ...snippetActions(ports), ...launcherActions(ports) }
}
