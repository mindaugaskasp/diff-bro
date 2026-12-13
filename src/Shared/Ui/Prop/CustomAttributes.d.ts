// strictTemplates refuses data-* attributes as unknown props; the reference below types $t.
/// <reference types="vue-i18n" />

export type CustomAttributes = Record<`data-${string}`, unknown>

declare module 'vue' {
  interface HTMLAttributes extends CustomAttributes {
    readonly 'data-testid'?: string
  }
  // A tour's anchor or a tooltip on a component falls through to its root:
  // strictTemplates reads each camelised.
  interface ComponentCustomProps {
    readonly ['dataTour']?: string | undefined
    readonly ['dataTip']?: string | undefined
    readonly ['dataSection']?: string | undefined
  }
}
