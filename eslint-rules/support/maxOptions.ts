import type { JSONSchema4 } from '@typescript-eslint/utils/json-schema'

export interface MaxOptions {
  readonly max: number
}

export const MAX_OPTIONS_SCHEMA: JSONSchema4[] = [
  {
    type: 'object',
    properties: { max: { type: 'integer', minimum: 0 } },
    required: ['max'],
    additionalProperties: false
  }
]
