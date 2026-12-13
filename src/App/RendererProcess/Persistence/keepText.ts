import { bridgeFunction } from '../WindowApi/bridgeFunction'
import { localKey } from './localKey'

// Writes past any hold: the file store where the window has one.
export function keepText(name: string, contents: string): void {
  const save = bridgeFunction('storeSave')
  if (save) save(name, contents)
  else localStorage.setItem(localKey(name), contents)
}
