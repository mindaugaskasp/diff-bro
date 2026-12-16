import { makeXlsx } from '../makeXlsx.ts'

export const WORKBOOK_FILES: Readonly<Record<string, Uint8Array>> = {
  'budget-2024.xlsx': makeXlsx([
    {
      name: 'Summary',
      rows: [
        ['Metric', 'Q2', 'Q3'],
        ['Revenue', 1180, 1245],
        ['Costs', 640, 690],
        ['Headcount', 42, 44]
      ]
    },
    {
      name: 'Regions',
      rows: [
        ['Region', 'Users', 'MRR'],
        ['EMEA', 9200, 74000],
        ['APAC', 6100, 48000],
        ['LATAM', 2100, 15000]
      ]
    }
  ]),
  // An inserted column and a sub-cent nudge, so the column alignment and the
  // tolerance control both have something to do when opened by hand.
  'budget-2025.xlsx': makeXlsx([
    {
      name: 'Summary',
      rows: [
        ['Metric', 'Q2', 'Q2 forecast', 'Q3'],
        ['Revenue', 1180, 1200, 1310],
        ['Costs', 640.004, 650, 690],
        ['Headcount', 42, 42, 47],
        ['Runway (mo)', 18, 18, 21]
      ]
    },
    {
      name: 'Regions',
      rows: [
        ['Region', 'Users', 'MRR'],
        ['EMEA', 9200, 74000],
        ['APAC', 6800, 52000],
        ['NA', 3400, 29000]
      ]
    }
  ]),
  // A title row above the header and the same ledger re-sorted: nearly all
  // "changed" under Auto, one moved amount and one dropped line when keyed on
  // Account + Centre. Account alone is a duplicate key, which the panel says.
  'ledger-before.xlsx': makeXlsx([
    {
      name: 'Ledger',
      rows: [
        ['Trial balance as at 30 Jun 2025'],
        ['Account', 'Centre', 'Description', 'Amount'],
        ['1001', 'EMEA', 'Bank', 128400.5],
        ['1001', 'APAC', 'Bank', 41200],
        ['1200', 'EMEA', 'Receivables', 96750.25],
        ['1200', 'APAC', 'Receivables', 30110],
        ['2100', 'EMEA', 'Payables', -74300],
        ['4000', 'EMEA', 'Revenue', -412900],
        ['5000', 'EMEA', 'Cost of sales', 233150.75],
        ['6100', 'EMEA', 'Payroll', 118000],
        ['6200', 'APAC', 'Travel', 9430.4]
      ]
    }
  ]),
  'ledger-after.xlsx': makeXlsx([
    {
      name: 'Ledger',
      rows: [
        ['Trial balance as at 31 Jul 2025'],
        ['Account', 'Centre', 'Description', 'Amount'],
        ['6200', 'APAC', 'Travel', 9430.4],
        ['4000', 'EMEA', 'Revenue', -412900],
        ['1200', 'APAC', 'Receivables', 30110],
        ['1001', 'APAC', 'Bank', 41200],
        ['5000', 'EMEA', 'Cost of sales', 233150.75],
        ['1200', 'EMEA', 'Receivables', 91020.25],
        ['1001', 'EMEA', 'Bank', 128400.5],
        ['2100', 'EMEA', 'Payables', -74300]
      ]
    }
  ]),
  // A workbook wide enough that the grid scrolls sideways — what the image
  // export reports as columns it cannot reach.
  'wide-metrics-a.xlsx': makeXlsx([
    {
      name: 'Weekly',
      rows: [
        ['Metric', ...Array.from({ length: 40 }, (_unused, index) => `W${String(index + 1)}`)],
        ['Signups', ...Array.from({ length: 40 }, (_unused, index) => 100 + index * 3)],
        ['Churn', ...Array.from({ length: 40 }, (_unused, index) => 5 + (index % 7))]
      ]
    }
  ]),
  'wide-metrics-b.xlsx': makeXlsx([
    {
      name: 'Weekly',
      rows: [
        ['Metric', ...Array.from({ length: 40 }, (_unused, index) => `W${String(index + 1)}`)],
        ['Signups', ...Array.from({ length: 40 }, (_unused, index) => 100 + index * 4)],
        ['Churn', ...Array.from({ length: 40 }, (_unused, index) => 5 + (index % 5))]
      ]
    }
  ])
}
