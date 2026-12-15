// What a link route asks of the platform: the person's confirmation, in a
// dialog over the window that asked, and the OS's browser.
export interface LinkPorts {
  readonly isConfirmed: (
    caller: unknown,
    ask: { readonly message: string; readonly detail: string }
  ) => Promise<boolean>
  readonly openExternal: (url: string) => Promise<void>
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
}
