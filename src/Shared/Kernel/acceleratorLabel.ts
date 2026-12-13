import { acceleratorKeys } from './acceleratorKeys'

export function acceleratorLabel(stated: unknown, isMac: boolean): string {
  return acceleratorKeys(stated, isMac).join(isMac ? ' ' : '+')
}
