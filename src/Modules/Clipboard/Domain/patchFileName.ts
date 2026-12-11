import { fileStem } from './fileStem'

// What a comparison's patch is copied as, from the name of its left side.
export function patchFileName(leftName: string | undefined): string {
  return `${fileStem(leftName, 'diff')}.patch`
}
