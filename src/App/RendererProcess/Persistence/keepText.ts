import { bridgeFunction } from '../WindowApi/bridgeFunction'
import { fieldOf } from '../WindowApi/fieldOf'
import { localKey } from './localKey'
import { STORE_FAILURES } from './storeFailures'

// Writes past any hold: the file store where the window has one.
export function keepText(name: string, contents: string): void {
  const save = bridgeFunction('storeSave')
  if (!save) {
    localStorage.setItem(localKey(name), contents)
    return
  }
  void Promise.resolve(save(name, contents)).then((answer) => {
    if (fieldOf(answer, 'ok') !== true) STORE_FAILURES.report(name)
  })
}
