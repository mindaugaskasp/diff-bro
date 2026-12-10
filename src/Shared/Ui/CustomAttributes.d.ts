// strictTemplates refuses data-* attributes as unknown props; the reference below types $t.
/// <reference types="vue-i18n" />

export type CustomAttributes = Record<`data-${string}`, unknown>

declare module 'vue' {
  interface HTMLAttributes extends CustomAttributes {
    readonly 'data-testid'?: string
  }
}
