// A drag's payload, by the two halves of it this app touches.
export interface DragSource {
  readonly types: ArrayLike<string>
  readonly ['getData']: (flavour: string) => string
}
