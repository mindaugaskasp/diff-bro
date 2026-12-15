// What a rejection or an error event carries; anything else is its own reason.
export function carriedReason(reported: unknown): unknown {
  if (typeof reported !== 'object' || reported === null) return reported
  const reason: unknown = Reflect.get(reported, 'reason') ?? Reflect.get(reported, 'error')
  return reason ?? reported
}
