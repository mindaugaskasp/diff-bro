import { KEY_FORMAT } from './keyFormat.ts'

export function isAcceptedKeyFormat(format: unknown): boolean {
  return format === KEY_FORMAT
}
