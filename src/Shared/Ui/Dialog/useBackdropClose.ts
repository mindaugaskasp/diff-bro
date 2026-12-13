type PressEvent = Pick<Event, 'target' | 'currentTarget'>

export interface BackdropClose {
  readonly onPointerDown: (event: PressEvent) => void
  readonly onClick: (event: PressEvent) => void
}

// A drag that starts inside the panel and releases over the backdrop still clicks the backdrop.
export function useBackdropClose(onClose: () => void): BackdropClose {
  let hasPressedBackdrop = false
  function onPointerDown(event: PressEvent): void {
    hasPressedBackdrop = event.target === event.currentTarget
  }
  function onClick(event: PressEvent): void {
    if (hasPressedBackdrop && event.target === event.currentTarget) onClose()
    hasPressedBackdrop = false
  }
  return { onPointerDown, onClick }
}
