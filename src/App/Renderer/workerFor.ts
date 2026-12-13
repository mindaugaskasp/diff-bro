import type { MonacoWorkers } from './MonacoSetupApi'

const FAMILIES: readonly (readonly [readonly string[], keyof MonacoWorkers])[] = [
  [['json'], 'json'],
  [['css', 'scss', 'less'], 'css'],
  [['html', 'handlebars', 'razor'], 'html'],
  [['typescript', 'javascript'], 'ts']
]

// The worker Monaco asks for under a label.
export function workerFor(workers: MonacoWorkers, label: string): Worker {
  const family = FAMILIES.find(([labels]) => labels.includes(label))?.[1] ?? 'editor'
  return new workers[family]()
}
