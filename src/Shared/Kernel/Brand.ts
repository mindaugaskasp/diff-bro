declare const brand: unique symbol

export type Brand<TBase, TName extends string> = TBase & { readonly [brand]: TName }
