import type { PublicKey } from '../../Domain/PublicKey/PublicKey'
import type { ReadKey } from './ReadKey'

export interface KeyReader {
  keyAt(path: string): Promise<ReadKey>
  keyIn(text: string): ReadKey
  fingerprintOf(sign: string, box: string): string
  isRotationValid(record: unknown, previousSignKey: string, next: PublicKey): boolean
}
