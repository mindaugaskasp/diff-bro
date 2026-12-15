import type { Timers } from '../../Application/Ports/PairingPorts'

// The platform's own timers, each named by a token so one can be cleared
// without knowing what the platform's own timer is.
export function platformTimers(): Timers {
  const live = new Map<symbol, ReturnType<typeof setTimeout>>()
  return {
    set: (run, delayMs): symbol => {
      const token = Symbol('timer')
      const pending = setTimeout(() => {
        live.delete(token)
        run()
      }, delayMs)
      live.set(token, pending)
      return token
    },
    clear: (timer): void => {
      if (typeof timer !== 'symbol') return
      clearTimeout(live.get(timer))
      live.delete(timer)
    }
  }
}
