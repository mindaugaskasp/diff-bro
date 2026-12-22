import { MDNS } from './mdns'
import type { Packet } from './Packet'

export function isServiceQuestion(packet: Packet | null): boolean {
  if (!packet || packet.isResponse) return false
  return packet.questions.some(
    (question) => question.name.toLowerCase() === MDNS.service && question.type === MDNS.pointer
  )
}
