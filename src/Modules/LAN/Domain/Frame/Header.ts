// What a frame says it is, before its body.
export type Header = Readonly<Record<string, unknown>> & { readonly type: string }
