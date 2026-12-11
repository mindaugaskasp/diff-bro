import type { Packet } from './decodePacket'
import { MDNS } from './mdns'

export function isServiceQuestion(packet: Packet | null): boolean {
  if (!packet || packet.isResponse) return false
  return packet.questions.some(
    (question) => question.name.toLowerCase() === MDNS.service && question.type === MDNS.pointer
  )
}
