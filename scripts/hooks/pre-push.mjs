import { PRE_PUSH_STEPS } from '../lib/hookSteps.mjs'
import { runSteps } from './runSteps.mjs'

runSteps('pre-push', PRE_PUSH_STEPS)
