import { z } from '../Kernel/z'

export type ResultSchema<
  TValue extends z.ZodType,
  TError extends z.ZodType
> = z.ZodDiscriminatedUnion<
  [
    z.ZodObject<{ ok: z.ZodLiteral<true>; value: TValue }>,
    z.ZodObject<{ ok: z.ZodLiteral<false>; error: TError }>
  ]
>

export function resultSchema<TValue extends z.ZodType, TError extends z.ZodType>(
  succeeded: TValue,
  failed: TError
): ResultSchema<TValue, TError> {
  return z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), value: succeeded }),
    z.object({ ok: z.literal(false), error: failed })
  ])
}
