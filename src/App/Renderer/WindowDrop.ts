// What a drop on the window reads off its event.
export interface DropTransfer {
  readonly types?: ArrayLike<string>
  readonly files?: ArrayLike<File>
  readonly ['getData']?: (flavour: string) => string
}

export interface WindowDrop {
  readonly ['dataTransfer']?: DropTransfer | null | undefined
  readonly target: unknown
  readonly clientX: number
  preventDefault: () => void
}
