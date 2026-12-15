import type { KeyReader } from '../../Application/Ports/KeyReader'
import { fingerprintOf } from './fingerprintOf'
import { isRotationValid } from '../Rotation/isRotationValid'
import { keyFileAt } from './keyFileAt'
import { parseKeyText } from './parseKeyText'

export const keyReader: KeyReader = {
  keyAt: keyFileAt,
  keyIn: parseKeyText,
  fingerprintOf,
  isRotationValid
}
