// What a failed key read reports: that its name was too long, or the fallback.
export function keyReadRefusal(fault: unknown, fallback = 'not-a-key'): string {
  const isTooLong = fault instanceof Error && fault.message === 'name-too-long'
  return isTooLong ? 'name-too-long' : fallback
}
