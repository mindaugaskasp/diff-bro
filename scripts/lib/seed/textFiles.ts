type LockEntry = readonly [name: string, version: string, isDev?: boolean]

const isDev = true

// One direct bump, two carried packages and one dropped, buried in a lockfile's worth of text.
const lockPackages = (entries: readonly LockEntry[]): object => ({
  lockfileVersion: 3,
  name: 'demo-app',
  packages: {
    '': {
      name: 'demo-app',
      dependencies: { vue: '^3.4.0', pinia: '^2.1.0' },
      devDependencies: { vitest: '^4.0.0' }
    },
    ...Object.fromEntries(
      entries.map(([name, version, isDevOnly]) => [
        `node_modules/${name}`,
        {
          version,
          resolved: `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`,
          license: 'MIT',
          ...(isDevOnly === true ? { dev: true } : {})
        }
      ])
    )
  }
})

const hugeJson = (numberAt: (index: number) => number): string =>
  Array.from(
    { length: 5000 },
    (_unused, index) => `  "k${String(index)}": ${String(numberAt(index))}`
  ).join(',\n')

export const TEXT_FILES: Readonly<Record<string, string>> = {
  'lock-before/package-lock.json': JSON.stringify(
    lockPackages([
      ['vue', '3.4.21'],
      ['pinia', '2.1.7'],
      ['vitest', '4.1.9', isDev],
      ['@vue/shared', '3.4.21'],
      ['@vue/reactivity', '3.4.21'],
      ['nanoid', '3.3.7'],
      ['tinybench', '2.9.0', isDev]
    ]),
    null,
    2
  ),
  'lock-after/package-lock.json': JSON.stringify(
    lockPackages([
      ['vue', '3.5.13'],
      ['pinia', '2.1.7'],
      ['vitest', '4.1.10', isDev],
      ['@vue/shared', '3.5.13'],
      ['@vue/reactivity', '3.5.13'],
      ['tinybench', '2.9.0', isDev]
    ]),
    null,
    2
  ),
  'service-before.yaml': 'service:\n  name: diff-engine\n  replicas: 3\n  features: [a, b]\n',
  'service-after.yaml': 'service:\n  replicas: 6\n  name: diff-engine\n  features: [b, a, c]\n',
  // Two .csv files on disk: the Grid toggle only appears when BOTH sides are
  // delimited, so a pair is the only useful fixture.
  'totals-before.csv':
    'region,q2,q3\n"Nordics, EMEA",9200,74000\nAPAC,6100,48000\nLATAM,2100,15000\n',
  'totals-after.csv':
    'region,q2,q2 forecast,q3\n"Nordics, EMEA",9200.004,9400,74000\nAPAC,6800,7000,52000\nNA,3400,3600,29000\n',
  'catalog-before.xml': '<catalog><item id="1"><price>9.99</price></item></catalog>\n',
  'catalog-after.xml': '<catalog><item id="1"><price>12.50</price></item></catalog>\n',
  // The two extensions "Open with" associates that nothing else here writes.
  'notes-before.md': '# Release notes\n\n- Sealed diffs\n- Excel grid\n\nShips **today**.\n',
  'notes-after.md':
    '# Release notes\n\n- Sealed diffs\n- Excel grid\n- Open with\n\nShips **tomorrow**.\n',
  'plain-before.txt': 'one\ntwo\nthree\n',
  'plain-after.txt': 'one\ntwo CHANGED\nthree\nfour\n',
  'huge-before.json': `{\n${hugeJson((index) => index)}\n}\n`,
  'huge-after.json': `{\n${hugeJson((index) => (index % 37 === 0 ? index + 1000 : index))}\n}\n`
}
