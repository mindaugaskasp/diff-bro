import { type RunAsked, type RunRefusal, runPlan } from './runPlan'

// Why a run may not start, or null when it may.
export function runRefusal(asked: RunAsked): RunRefusal | null {
  const plan = runPlan(asked)
  return plan.ok ? null : plan.error
}
