interface QuietSocket {
  once(event: 'data' | 'close', listener: () => void): unknown
  destroy(): unknown
}

// An accepted socket has this long to say something, or it is dropped.
export function firstByteDeadline(socket: QuietSocket, delayMs: number): void {
  const timer = setTimeout(() => socket.destroy(), delayMs)
  const standDown = (): void => {
    clearTimeout(timer)
  }
  socket.once('data', standDown)
  socket.once('close', standDown)
}
