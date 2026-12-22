import { bufferBudget } from './bufferBudget'
import { SOCKET_LIMITS } from './socketLimits'

// One for the whole process: the cap is on what main buffers, not on what one
// listener or one address does.
export const RECEIVE_BUDGET = bufferBudget(SOCKET_LIMITS.maxBufferedBytes)
