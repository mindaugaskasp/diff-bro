import { launcherFocus } from '../../../Modules/QuickLook/index'
import { fieldOf } from '../Legacy/fieldOf'

interface Page {
  once(event: 'destroyed', listener: () => void): unknown
}

const isPage = (sender: unknown): sender is Page => typeof fieldOf(sender, 'once') === 'function'

// A plain yes or no from Settings' capture field, and nothing else: it names
// no window, path or key. A page that goes away stops the capture with it.
export function armShortcutCapture(caller: unknown, stated: unknown): void {
  const sender = fieldOf(caller, 'sender')
  launcherFocus.arm(stated, (forget) => {
    if (isPage(sender)) sender.once('destroyed', forget)
  })
}
