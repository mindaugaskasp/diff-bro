// #332: an exported interface that several files share lives in a file named
// after it, and a class file exports no interface beside its class.
import ts from 'typescript'

export interface SourceFacts {
  readonly file: string
  readonly hasClass: boolean
  readonly interfaces: readonly string[]
  // Every name this file imports or re-exports from another, by that file's path.
  readonly named: readonly (readonly [target: string, name: string])[]
}

export interface StrayInterface {
  readonly key: string
  readonly reason: string
}

const SURFACE = /^src\/Modules\/[^/]+\/(index|renderer)\.ts$/
const SHARED_FROM = 2

const folderOf = (file: string): string => file.slice(0, file.lastIndexOf('/'))
const stemOf = (file: string): string =>
  file.slice(file.lastIndexOf('/') + 1).replace(/\.(ts|vue)$/, '')

const isExported = (node: ts.InterfaceDeclaration): boolean =>
  (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export) !== 0

function scriptOf(file: string, text: string): string {
  if (!file.endsWith('.vue')) return text
  return [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map((found) => found[1])
    .join('\n')
}

type Bindings = ts.NamedImportBindings | ts.NamedExportBindings | undefined

function bindingsOf(node: ts.Statement): Bindings {
  if (ts.isImportDeclaration(node)) return node.importClause?.namedBindings
  return ts.isExportDeclaration(node) ? node.exportClause : undefined
}

function namedFrom(node: ts.Statement): readonly string[] {
  const bindings = bindingsOf(node)
  if (!bindings || ts.isNamespaceImport(bindings) || ts.isNamespaceExport(bindings)) return []
  return bindings.elements.map((element) => (element.propertyName ?? element.name).text)
}

function specifierOf(node: ts.Statement): string | null {
  const isLinking = ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
  const specifier = isLinking ? node.moduleSpecifier : undefined
  return specifier && ts.isStringLiteral(specifier) ? specifier.text : null
}

export function sourceFacts(
  file: string,
  text: string,
  resolve: (from: string, specifier: string) => string | null
): SourceFacts {
  const source = ts.createSourceFile(file, scriptOf(file, text), ts.ScriptTarget.Latest, true)
  const named = source.statements.flatMap((node) => {
    const specifier = specifierOf(node)
    const target = specifier === null ? null : resolve(file, specifier)
    return target === null ? [] : namedFrom(node).map((name) => [target, name] as const)
  })
  return {
    file,
    hasClass: source.statements.some((node) => ts.isClassDeclaration(node)),
    interfaces: source.statements
      .filter((node) => ts.isInterfaceDeclaration(node))
      .filter((node) => isExported(node))
      .map((node) => node.name.text),
    named
  }
}

function userCounts(all: readonly SourceFacts[]): Map<string, number> {
  const users = new Map<string, Set<string>>()
  for (const { file, named } of all) {
    for (const [target, name] of named) {
      const key = `${target}#${name}`
      users.set(key, (users.get(key) ?? new Set()).add(file))
    }
  }
  return new Map([...users].map(([key, files]) => [key, files.size]))
}

// A file of the interface's name in another case is already there (rowWindow.ts
// beside RowWindow), and two paths that differ only in case cannot both exist.
function isNameTaken(file: string, name: string, lowered: ReadonlySet<string>): boolean {
  return lowered.has(`${folderOf(file)}/${name}.ts`.toLowerCase())
}

export function strayInterfaces(all: readonly SourceFacts[]): StrayInterface[] {
  const counts = userCounts(all)
  const lowered = new Set(all.map(({ file }) => file.toLowerCase()))
  const homes = all.filter(({ file }) => file.endsWith('.ts') && !SURFACE.test(file))
  return homes.flatMap(({ file, hasClass, interfaces }) =>
    interfaces
      .filter((name) => name !== stemOf(file) && !isNameTaken(file, name, lowered))
      .flatMap((name) => {
        const key = `${file}#${name}`
        const users = counts.get(key) ?? 0
        if (hasClass) return [{ key, reason: 'is exported beside a class' }]
        if (users < SHARED_FROM) return []
        return [{ key, reason: `is imported by ${String(users)} files` }]
      })
  )
}
