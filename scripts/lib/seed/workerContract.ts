import { z } from '../../../src/Shared/Kernel/z.ts'

// What seedLocal hands the Electron worker, and what the worker reports back.

const SnippetSchema = z.object({
  name: z.string(),
  language: z.string(),
  tags: z.array(z.string()),
  favorite: z.boolean().optional(),
  secret: z.boolean().optional(),
  content: z.string()
})

const DiffSchema = z.object({
  name: z.string(),
  tags: z.array(z.string()),
  favorite: z.boolean().optional(),
  createdAt: z.number(),
  expiresAt: z.number().nullable(),
  from: z.string().nullable().optional(),
  payload: z.unknown()
})

const RecipientSchema = z.object({
  label: z.string(),
  email: z.string().nullable(),
  pub: z.object({ sign: z.string(), box: z.string() })
})

const SealedSpecSchema = z.object({ name: z.string(), all: z.boolean(), snapshot: z.unknown() })

const SeedScopeSchema = z.object({
  seedTag: z.string(),
  keyPrefix: z.string(),
  seedDir: z.string()
})

const CleanPayloadSchema = SeedScopeSchema.extend({ clean: z.literal(true) })

const FillPayloadSchema = SeedScopeSchema.extend({
  clean: z.literal(false),
  palette: z.array(z.string()),
  snippets: z.array(SnippetSchema),
  diffs: z.array(DiffSchema),
  recipients: z.array(RecipientSchema),
  sealed: z.array(SealedSpecSchema)
})

export const SeedPayloadSchema = z.discriminatedUnion('clean', [
  CleanPayloadSchema,
  FillPayloadSchema
])

export const SeedReportSchema = z.object({
  error: z.string().optional(),
  removed: z.number().optional(),
  keys: z.number().optional(),
  snippets: z.number().optional(),
  diffs: z.number().optional(),
  kept: z.number().optional(),
  sealed: z.array(z.string()).optional(),
  dataDir: z.string().optional()
})

export type SeedPayload = z.infer<typeof SeedPayloadSchema>
export type FillPayload = z.infer<typeof FillPayloadSchema>
export type CleanPayload = z.infer<typeof CleanPayloadSchema>
export type SeedReport = z.infer<typeof SeedReportSchema>
export type SnippetSeed = z.infer<typeof SnippetSchema>
export type DiffSeed = z.infer<typeof DiffSchema>
export type RecipientSeed = z.infer<typeof RecipientSchema>
export type SealedSpec = z.infer<typeof SealedSpecSchema>
