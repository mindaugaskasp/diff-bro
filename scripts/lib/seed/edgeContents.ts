// Generated where the size is the point; typed out where the shape is.

const PAD = 4

export const lines = (count: number, line: (index: number) => string): string =>
  Array.from({ length: count }, (_unused, index) => line(index)).join('\n')

const key = (index: number): string => `key_${String(index).padStart(PAD, '0')}`

export const BIG_LEFT = lines(5000, (index) => `  "${key(index)}": "value ${String(index)}",`)
export const BIG_RIGHT = lines(5000, (index) =>
  index % 37 === 0
    ? `  "${key(index)}": "CHANGED ${String(index)}",`
    : `  "${key(index)}": "value ${String(index)}",`
)

export const wideLines = (marker: string): string =>
  lines(40, (index) => `row ${String(index)}: ${marker}${'-'.repeat(600)}| end`)

export const YAML_BEFORE = `service:
  name: diff-engine
  replicas: 3
  limits:
    cpu: "1"
    memory: 512Mi
  features: [structure-view, sealed-share]
`
export const YAML_AFTER = `service:
  replicas: 6
  name: diff-engine
  limits:
    memory: 1Gi
    cpu: "2"
  features: [sealed-share, structure-view, streaming]
`

// One inserted stage and one re-pointed edge: the change a text diff reads badly.
export const MMD_BEFORE = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Transform[Transform]
  Validate -- no --> Reject[Reject]
  Transform --> Publish[Publish]`

export const MMD_AFTER = `flowchart TD
  Ingest[Ingest] --> Validate{Valid?}
  Validate -- yes --> Enrich[Enrich]
  Enrich --> Transform[Transform]
  Validate -- no --> Quarantine[Quarantine]
  Transform --> Publish[Publish]`

// Thirty untouched services are the point: they are what "Focus on changes" hides.
const serviceTail = (): string =>
  lines(24, (index) => `  core --> svc${String(index).padStart(2, '0')}[service ${String(index)}]`)

export const BIG_MMD_BEFORE = `flowchart LR
  edge[edge proxy] --> gateway[gateway]
  gateway --> orders[orders]
  gateway --> catalog[catalog]
  orders --> billing_legacy[billing-legacy]
  orders --> core[core bus]
  catalog --> core
${serviceTail()}`

export const BIG_MMD_AFTER = `flowchart LR
  edge[edge proxy] --> authz[authz]
  authz --> api_gateway[api-gateway]
  api_gateway --> orders[orders]
  api_gateway --> catalog[catalog]
  orders --> ledger[ledger]
  orders --> core[core bus]
  catalog --> core
${serviceTail()}`

// A quoted comma, so the grid has to keep a field whole.
export const CSV_BEFORE = `region,q2,q3
"Nordics, EMEA",9200,74000
APAC,6100,48000
LATAM,2100,15000
`
export const CSV_AFTER = `region,q2,q2 forecast,q3
"Nordics, EMEA",9200.004,9400,74000
APAC,6800,7000,52000
NA,3400,3600,29000
`
