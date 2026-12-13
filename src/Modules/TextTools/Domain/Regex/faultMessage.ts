export function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}
