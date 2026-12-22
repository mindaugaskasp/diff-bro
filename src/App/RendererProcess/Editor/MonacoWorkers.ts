import type { WorkerClass } from './WorkerClass'

// A worker per language family; the editor's serves the rest.
export interface MonacoWorkers {
  readonly editor: WorkerClass
  readonly json: WorkerClass
  readonly css: WorkerClass
  readonly html: WorkerClass
  readonly ts: WorkerClass
}
