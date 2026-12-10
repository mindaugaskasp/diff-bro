// What every typed template may use: vue-i18n's $t, and data-* attributes, which
// strictTemplates otherwise refuses as unknown props.
/// <reference types="vue-i18n" />

export type CustomAttributes = Record<`data-${string}`, unknown>

declare module 'vue' {
  interface HTMLAttributes extends CustomAttributes {
    readonly 'data-testid'?: string
  }
}
