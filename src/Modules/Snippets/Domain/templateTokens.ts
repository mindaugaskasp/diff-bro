import { clockTime } from './clockTime'
import { isoDate } from './isoDate'
import { isoWeek } from './isoWeek'

export interface TemplateToken {
  readonly token: string
  // A catalogue key and not a label: a table built at module load would
  // freeze the language the app started in.
  readonly labelKey: string
  readonly resolve: (now: Date, locale: string) => string
}

const dayShifted = (moment: Date, days: number): Date =>
  new Date(moment.getFullYear(), moment.getMonth(), moment.getDate() + days)

const spellOut =
  (part: Intl.DateTimeFormatOptions): TemplateToken['resolve'] =>
  (now, locale) =>
    new Intl.DateTimeFormat(locale, part).format(now)

// Every token a name may hold, in the order the hint lists them.
export const TEMPLATE_TOKENS: readonly TemplateToken[] = [
  { token: 'today', labelKey: 'snippetTemplates.today', resolve: isoDate },
  { token: 'time', labelKey: 'snippetTemplates.time', resolve: clockTime },
  {
    token: 'now',
    labelKey: 'snippetTemplates.now',
    resolve: (now) => `${isoDate(now)} ${clockTime(now)}`
  },
  {
    token: 'yesterday',
    labelKey: 'snippetTemplates.yesterday',
    resolve: (now) => isoDate(dayShifted(now, -1))
  },
  {
    token: 'tomorrow',
    labelKey: 'snippetTemplates.tomorrow',
    resolve: (now) => isoDate(dayShifted(now, 1))
  },
  { token: 'week', labelKey: 'snippetTemplates.week', resolve: isoWeek },
  {
    token: 'weekday',
    labelKey: 'snippetTemplates.weekday',
    resolve: spellOut({ weekday: 'long' })
  },
  { token: 'month', labelKey: 'snippetTemplates.month', resolve: spellOut({ month: 'long' }) },
  {
    token: 'year',
    labelKey: 'snippetTemplates.year',
    resolve: (now) => now.getFullYear().toString()
  }
]
