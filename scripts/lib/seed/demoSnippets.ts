import type { SnippetFixture } from './fixtureTypes.ts'

// One entry per snippet language worth showing, most recent first.
export const SNIPPETS: readonly SnippetFixture[] = [
  {
    name: 'Service architecture',
    language: 'mermaid',
    tags: ['design'],
    ['favorite']: true,
    content: `flowchart LR
  Client -->|HTTPS| Gateway
  Gateway --> Auth[Auth service]
  Gateway --> Diff[Diff engine]
  Diff --> Vault[(Encrypted vault)]
  Auth --> Vault`
  },
  {
    name: 'Feature flags',
    language: 'json',
    tags: ['config', 'frontend'],
    content: `{
  "flags": {
    "quickLookUp": true,
    "dailyThemeRotation": false,
    "spreadsheetDiff": true
  },
  "rollout": { "percent": 25 }
}`
  },
  {
    name: 'Release notes 3.5',
    language: 'jira',
    tags: ['release'],
    content: `h2. Diff Bro 3.5

* *Quick look-up* — summon a floating search with a global shortcut
* Nine themes, including a Matrix rain theme
{code:bash}brew upgrade --cask diff-bro{code}
Thanks to everyone who [reported issues|https://example.com].`
  },
  {
    name: 'Invoice total',
    language: 'php',
    tags: ['backend'],
    content: `<?php
function invoiceTotal(array $lines): float
{
    return array_reduce($lines, fn ($sum, $l) => $sum + $l['qty'] * $l['price'], 0.0);
}`
  },
  {
    name: 'Active users query',
    language: 'sql',
    tags: ['db', 'analytics'],
    content: `SELECT region, COUNT(*) AS users
FROM sessions
WHERE last_seen > now() - interval '30 days'
GROUP BY region
ORDER BY users DESC;`
  },
  {
    name: 'Deployment',
    language: 'yaml',
    tags: ['k8s', 'infra'],
    content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: diff-engine
spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: engine
          image: diff-engine:3.5`
  },
  {
    name: 'Backfill script',
    language: 'python',
    tags: ['backend', 'db'],
    content: `import sys

def backfill(rows):
    for row in rows:
        row["migrated"] = True
        yield row

if __name__ == "__main__":
    print(f"backfilling {sys.argv[1]}")`
  },
  {
    name: 'Debounce helper',
    language: 'javascript',
    tags: ['frontend'],
    content: `export function debounce(fn, ms) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
}`
  },
  {
    name: 'Diff result type',
    language: 'typescript',
    tags: ['frontend'],
    content: `export interface DiffResult {
  additions: number
  deletions: number
  identical: boolean
  sides: [left: string, right: string]
}`
  },
  {
    name: 'Release script',
    language: 'shell',
    tags: ['infra', 'release'],
    content: `#!/usr/bin/env bash
set -euo pipefail
npm run check
npm run build
git tag "v$1" && git push --tags`
  },
  {
    name: 'Maven dependency',
    language: 'xml',
    tags: ['backend'],
    content: `<dependency>
  <groupId>com.example</groupId>
  <artifactId>diff-core</artifactId>
  <version>3.5.0</version>
</dependency>`
  },
  {
    name: 'Contributing notes',
    language: 'markdown',
    tags: ['docs'],
    content: `## Contributing

1. \`npm run check\` must pass
2. Keep components under 250 lines
3. New UI is verified in **both** themes`
  },
  {
    name: 'Health handler',
    language: 'go',
    tags: ['backend'],
    content: `func Health(w http.ResponseWriter, r *http.Request) {
    w.Header().Set("Content-Type", "application/json")
    w.Write([]byte(\`{"status":"ok"}\`))
}`
  },
  {
    name: 'Checksum',
    language: 'rust',
    tags: ['backend'],
    content: `fn checksum(bytes: &[u8]) -> u32 {
    bytes.iter().fold(0u32, |acc, b| acc.wrapping_add(*b as u32))
}`
  },
  {
    name: 'App image',
    language: 'dockerfile',
    tags: ['infra'],
    content: `FROM node:20-slim
WORKDIR /app
COPY . .
RUN npm ci && npm run build
CMD ["npm", "start"]`
  }
]
