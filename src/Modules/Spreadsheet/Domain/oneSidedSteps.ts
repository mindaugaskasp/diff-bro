import type { EditStep } from './EditStep'

// The steps for a run of entries only one side has.
export function oneSidedSteps(side: 'left' | 'right', from: number, until: number): EditStep[] {
  return Array.from({ length: Math.max(0, until - from) }, (_step, offset) =>
    side === 'left' ? { left: from + offset, right: null } : { left: null, right: from + offset }
  )
}
