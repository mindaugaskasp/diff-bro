// What the keys of a menu bar are told about it. They read the rest off the
// document: a menu's button carries `data-menu`, and a button that opens a
// menu sits beside it in one parent.
export interface MenubarWiring {
  readonly bar: () => HTMLElement | null
  readonly openId: () => string | null
  readonly open: (id: string | null) => void
}
