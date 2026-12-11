import { RateLimit, burstRunner } from '../../Modules/LAN/index'

export function createRateLimit({ limit, windowMs }) {
  const rate = new RateLimit(limit, windowMs)
  return { allow: (key, now) => rate.isAllowed(key, now), size: () => rate.size() }
}

export const coalesce = burstRunner
