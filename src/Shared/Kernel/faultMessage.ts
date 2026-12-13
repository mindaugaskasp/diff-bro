// What a caught fault says, whether or not it was thrown as an Error.
export function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}
