import type { TimeZone } from './TimeZone'

type WallClock = readonly [year: number, month: number, day: number, hour: number, minute: number]

const pad = (part: number): string => String(part).padStart(2, '0')

function wallClockOf(moment: Date, zone: TimeZone): WallClock {
  if (zone === 'UTC') {
    return [
      moment.getUTCFullYear(),
      moment.getUTCMonth() + 1,
      moment.getUTCDate(),
      moment.getUTCHours(),
      moment.getUTCMinutes()
    ]
  }
  return [
    moment.getFullYear(),
    moment.getMonth() + 1,
    moment.getDate(),
    moment.getHours(),
    moment.getMinutes()
  ]
}

export function nowLocalInput(zone: TimeZone = 'UTC', moment = new Date()): string {
  const [year, month, day, hour, minute] = wallClockOf(moment, zone)
  return `${String(year)}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`
}
