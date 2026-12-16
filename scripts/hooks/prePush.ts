import { PRE_PUSH_STEPS } from '../lib/hookSteps.ts'
import { runSteps } from './runSteps.ts'

runSteps('pre-push', PRE_PUSH_STEPS)
