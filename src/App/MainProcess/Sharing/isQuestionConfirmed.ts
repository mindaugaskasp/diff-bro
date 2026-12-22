import { dialog } from 'electron'
import { t } from '../Locale/t'

interface Question {
  readonly message: string
  readonly detail: string
  readonly confirmLabel: string
}

const CONFIRM = 0
const CANCEL = 1

// Asked by main: a window can neither answer it nor keep it from showing.
// Enter presses Cancel.
export async function isQuestionConfirmed(question: Question): Promise<boolean> {
  const pressed = await dialog.showMessageBox({
    type: 'question',
    buttons: [question.confirmLabel, t('common.cancel')],
    defaultId: CANCEL,
    cancelId: CANCEL,
    message: question.message,
    detail: question.detail
  })
  return pressed.response === CONFIRM
}
