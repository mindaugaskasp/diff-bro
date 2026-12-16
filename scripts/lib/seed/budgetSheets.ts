import type { Sheet } from '../makeXlsx.ts'

// Same shape both years so the changes read as edits: Q3 is revised, and Q4 is new in 2025.
export const BUDGET_2024: readonly Sheet[] = [
  {
    name: 'Q3',
    rows: [
      ['Cost centre', 'Owner', 'Budget', 'Spent'],
      ['Infrastructure', 'Platform', 48000, 46120],
      ['Licences', 'IT', 12500, 12500],
      ['Travel', 'Sales', 9000, 7430],
      ['Contractors', 'Delivery', 31000, 33800],
      ['Total', '', 100500, 99850]
    ]
  }
]

export const BUDGET_2025: readonly Sheet[] = [
  {
    name: 'Q3',
    rows: [
      ['Cost centre', 'Owner', 'Budget', 'Spent'],
      ['Infrastructure', 'Platform', 52000, 46120],
      ['Licences', 'IT', 12500, 11900],
      ['Travel', 'Sales', 9000, 7430],
      ['Contractors', 'Delivery', 24000, 33800],
      ['Total', '', 97500, 99850]
    ]
  },
  {
    name: 'Q4',
    rows: [
      ['Cost centre', 'Owner', 'Budget', 'Spent'],
      ['Infrastructure', 'Platform', 55000, 0],
      ['Licences', 'IT', 13750, 0]
    ]
  }
]
