import type { Disposable } from './Disposable'

export type Listening<TEvent> = (listener: (event: TEvent) => void) => Disposable
