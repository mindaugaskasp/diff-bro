import type { SnippetFixture } from './fixtureTypes.ts'

// Snippets the screenshot set does not cover.
export const EXTRA_SNIPPETS: readonly SnippetFixture[] = [
  {
    name: 'Nginx reverse proxy',
    language: 'plaintext',
    tags: ['infra', 'nginx'],
    content: `server {
  listen 443 ssl http2;
  server_name diffbro.local;

  location /api/ {
    proxy_pass         http://127.0.0.1:8080/;
    proxy_set_header   Host $host;
    proxy_read_timeout 60s;
  }
}`
  },
  {
    name: 'Recent orders by region',
    language: 'sql',
    tags: ['sql', 'reporting'],
    content: `SELECT r.name AS region, COUNT(*) AS orders, SUM(o.total) AS revenue
FROM orders o
JOIN regions r ON r.id = o.region_id
WHERE o.placed_at >= NOW() - INTERVAL '30 days'
GROUP BY r.name
HAVING COUNT(*) > 10
ORDER BY revenue DESC;`
  },
  {
    name: 'Kubernetes deployment',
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
          image: registry.local/diff-engine:3.5.0
          resources:
            limits: { cpu: "1", memory: 512Mi }`
  },
  {
    // csv is not a Monaco language, so this is honestly plain text.
    name: 'Cost centre codes',
    language: 'plaintext',
    tags: ['csv', 'finance'],
    content: `code,centre,owner
1000,Platform,ana
1200,"Data, Analytics",bo
1400,Support,cai
`
  },
  {
    name: 'Release checklist',
    language: 'markdown',
    tags: ['release', 'process'],
    content: `## Before tagging

- [ ] \`npm run check\` green
- [ ] \`make e2e\` green
- [ ] CHANGELOG updated
- [ ] Version bumped in \`package.json\``
  },
  {
    name: 'Retry with backoff',
    language: 'typescript',
    tags: ['frontend', 'util'],
    content: `export async function retry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  let wait = 200
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i === attempts - 1) throw err
      await new Promise((r) => setTimeout(r, wait))
      wait *= 2
    }
  }
  throw new Error('unreachable')
}`
  },
  {
    name: 'Purge old exports',
    language: 'shell',
    tags: ['ops', 'cron'],
    content: `#!/usr/bin/env bash
set -euo pipefail
find "\${EXPORT_DIR:?}" -maxdepth 1 -name '*.png' -mtime +14 -print -delete`
  },
  {
    name: 'Deploy pipeline',
    language: 'mermaid',
    tags: ['design', 'ci'],
    content: `sequenceDiagram
  Developer->>CI: push tag
  CI->>CI: build + test
  CI->>Registry: publish image
  Registry-->>Cluster: rollout
  Cluster-->>Developer: green`
  },
  {
    name: 'Staging DB password',
    language: 'plaintext',
    tags: ['secret', 'staging'],
    ['secret']: true,
    content: 'pg://diffbro:hunter2-not-really@staging-db.internal:5432/diffbro'
  },
  {
    name: 'Release notes template',
    language: 'markdown',
    tags: ['release', 'template'],
    content: `## {{version}} — {{date}}

**Highlights**
- {{highlight}}

Shipped by {{author}}.`
  },
  {
    name: 'Long single line',
    language: 'plaintext',
    tags: ['edge-case'],
    content: `token=${'x'.repeat(4000)}`
  }
]
