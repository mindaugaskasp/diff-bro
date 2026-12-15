import { ROTATION_FORMAT } from '../../Domain/Rotation/rotationFormat'

// What both keys of a rotation sign.
export function rotationBytes(previous: string, next: string, when: number): Buffer {
  return Buffer.from(`${ROTATION_FORMAT}|${previous}|${next}|${String(when)}`)
}
