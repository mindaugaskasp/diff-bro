import { readFileSync } from 'node:fs'
import { defaultLogFolder } from './defaultLogFolder'
import { fieldOf } from '../Legacy/fieldOf'
import { logPointerPath } from './logPointerPath'

function pointedFolder(): unknown {
  try {
    return fieldOf(JSON.parse(readFileSync(logPointerPath(), 'utf8')), 'dir')
  } catch {
    return null
  }
}

// The folder the pointer names, or the default when it names none.
export function logFolder(): string {
  const pointed = pointedFolder()
  return typeof pointed === 'string' && pointed !== '' ? pointed : defaultLogFolder()
}
