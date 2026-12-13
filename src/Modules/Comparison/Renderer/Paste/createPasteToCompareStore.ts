import { defineStore } from 'pinia'
import { t } from '../../../../Shared/Ui/Locale/t'
import type {
  PasteToCompareActions,
  PasteToComparePorts,
  PasteToCompareSelf,
  PasteToCompareState,
  PasteToCompareStoreDefinition
} from './PasteToCompareStore'

type Asking = Pick<PasteToCompareActions, 'request' | 'confirmEnter'>
type Answering = Pick<PasteToCompareActions, 'confirmOverwrite' | 'cancel'>

// Copied files are unambiguous, so they load without a prompt, the way
// dropped ones do, with its own confirm.
async function isFilesTaken(ports: PasteToComparePorts): Promise<boolean> {
  const files = (await ports.clipboard.files()).filter((file) => file !== null)
  if (files.length > 0) await ports.comparison().dropFiles(files)
  return files.length > 0
}

function asking(ports: PasteToComparePorts): Asking & ThisType<PasteToCompareSelf> {
  const isGrid = (): boolean => {
    const { left, right } = ports.comparison()
    return left?.kind === 'spreadsheet' || right?.kind === 'spreadsheet'
  }
  return {
    // The prompt is for pasted text, where entering paste mode is a real
    // decision: the clipboard is not read before the answer.
    async request(): Promise<void> {
      if (this.prompt !== null) return
      if (isGrid()) {
        ports.comparison().showNotice(t('diffNotices.pasteNotSpreadsheet'))
        return
      }
      if (!(await isFilesTaken(ports))) this.prompt = 'enter'
    },
    async confirmEnter(): Promise<void> {
      const text = (await ports.clipboard.readText()) ?? ''
      this.prompt = null
      if (text.trim() === '') {
        ports.comparison().showNotice(t('diffNotices.clipboardEmptyNothingToPaste'))
        return
      }
      if (ports.comparison().pasteText(text) === 'placed') return
      this.pendingText = text
      this.prompt = 'overwrite'
    }
  }
}

function answering(ports: PasteToComparePorts): Answering & ThisType<PasteToCompareSelf> {
  return {
    confirmOverwrite(): void {
      const text = this.pendingText
      this.cancel()
      ports.comparison().overwriteLeft(text)
    },
    cancel(): void {
      this.pendingText = ''
      this.prompt = null
    }
  }
}

// Paste to compare: the gesture, its two prompts, and where the
// clipboard's text lands. The pasted sides themselves are the comparison's.
export function createPasteToCompareStore(
  ports: PasteToComparePorts
): PasteToCompareStoreDefinition {
  return defineStore('pasteToCompare', {
    state: (): PasteToCompareState => ({ prompt: null, pendingText: '' }),
    actions: { ...asking(ports), ...answering(ports) }
  })
}
