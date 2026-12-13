import type { CopyText } from '../../../../Shared/Ports/CopyText'
import { type CopyFeedback, useCopyFeedback } from '../../../../Shared/Ui/Control/useCopyFeedback'

export interface Copy {
  readonly copied: CopyFeedback['copied']
  // The mark tells a panel with several copy buttons which one was pressed.
  readonly copy: (text: string, mark?: string) => Promise<void>
  // Marks the flash with the text itself.
  readonly copyMarked: (text: string) => Promise<void>
}

// Copies through the port and acknowledges it at the click. Nothing to copy is
// not a copy, and a refused write shows no tick.
export function useCopy(copyText: CopyText): Copy {
  const { copied, flash } = useCopyFeedback()
  const copy = async (text: string, mark?: string): Promise<void> => {
    if (text === '') return
    const answer = await copyText(text)
    if (answer.ok) flash(mark ?? true)
  }
  return { copied, copy, copyMarked: (text) => copy(text, text) }
}
