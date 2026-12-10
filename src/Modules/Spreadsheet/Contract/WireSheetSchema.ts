import { z } from '../../../Shared/Kernel/z'

const MOST_ROWS = 2_000_000
const MOST_COLUMNS = 16_384
const FORMULA_CAP = 400

const CellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()])

const WireCellMetaSchema = z.object({
  f: z.string().max(FORMULA_CAP).optional(),
  n: z.string().max(FORMULA_CAP).optional(),
  d: z.string().optional(),
  e: z.literal(true).optional(),
  dt: z.literal(true).optional()
})

// One worksheet as main sends it and as a saved comparison holds it. The names
// are a file format: older saved comparisons carry them, so they do not change.
export const WireSheetSchema = z.object({
  name: z.string(),
  rows: z.array(z.array(CellValueSchema).max(MOST_COLUMNS)).max(MOST_ROWS).optional(),
  cells: z.array(z.tuple([z.number(), z.number(), WireCellMetaSchema])).optional(),
  hidden: z.boolean().optional(),
  hiddenRows: z.array(z.number()).optional(),
  truncated: z.boolean().optional()
})

export type WireSheet = z.infer<typeof WireSheetSchema>
