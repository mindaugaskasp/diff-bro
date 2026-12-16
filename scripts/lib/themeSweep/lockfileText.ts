export const lockfileText = (version: string): string =>
  JSON.stringify(
    {
      lockfileVersion: 3,
      packages: {
        '': { dependencies: { vue: '^3.4.0' } },
        'node_modules/vue': { version, license: 'MIT' },
        'node_modules/@vue/shared': { version }
      }
    },
    null,
    2
  )
