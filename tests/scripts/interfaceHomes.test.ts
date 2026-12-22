import { describe, expect, it } from 'vitest'
import { type SourceFacts, sourceFacts, strayInterfaces } from '../../scripts/lib/interfaceHomes.ts'

const beside = (from: string, specifier: string): string | null =>
  specifier.startsWith('.')
    ? `${from.slice(0, from.lastIndexOf('/'))}/${specifier.slice(2)}.ts`
    : null

const factsOf = (file: string, text: string): SourceFacts => sourceFacts(file, text, beside)

const user = (file: string, names: string, from: string): SourceFacts =>
  factsOf(file, `import type { ${names} } from './${from}'\n`)

const HOME = 'src/Modules/Mail/Domain/mailText.ts'
const SHARED =
  'export interface MailLine { readonly to: string }\nexport function mailText(): void {}\n'

const keysOf = (all: readonly SourceFacts[]): string[] => strayInterfaces(all).map(({ key }) => key)

describe('sourceFacts', () => {
  it('reads the exported interfaces, the class and the names taken from other files', () => {
    const facts = factsOf(
      'src/Modules/Mail/Application/MailService.ts',
      `import { type MailLine as Line, mailLine } from './mailLine'
import * as os from 'node:os'
export { mailLine as line } from './mailLine'
interface Hidden {}
export interface MailPorts {}
export class MailService {}
`
    )
    expect(facts.hasClass).toBe(true)
    expect(facts.interfaces).toEqual(['MailPorts'])
    expect(facts.named.map(([, name]) => name)).toEqual(['MailLine', 'mailLine', 'mailLine'])
  })

  it('reads a component by its script, and nothing from a namespace', () => {
    const facts = factsOf(
      'src/Modules/Mail/Renderer/MailRow.vue',
      `<template><p /></template>\n<script setup lang="ts">\nimport type { MailLine } from './mailLine'\nexport * as all from './mailLine'\n</script>\n`
    )
    expect(facts.named).toEqual([['src/Modules/Mail/Renderer/mailLine.ts', 'MailLine']])
  })
})

describe('strayInterfaces', () => {
  it('is quiet about an interface one other file reads', () => {
    const all = [
      factsOf(HOME, SHARED),
      user('src/Modules/Mail/Domain/first.ts', 'MailLine', 'mailText')
    ]
    expect(keysOf(all)).toEqual([])
  })

  it('reports one that two other files read, by where it is and how many read it', () => {
    const all = [
      factsOf(HOME, SHARED),
      user('src/Modules/Mail/Domain/first.ts', 'MailLine', 'mailText'),
      user('src/Modules/Mail/Domain/second.ts', 'MailLine', 'mailText')
    ]
    expect(strayInterfaces(all)).toEqual([
      { key: `${HOME}#MailLine`, reason: 'is imported by 2 files' }
    ])
  })

  it('is quiet once the interface has the file named after it', () => {
    const home = 'src/Modules/Mail/Domain/MailLine.ts'
    const all = [
      factsOf(home, 'export interface MailLine {}\n'),
      user('src/Modules/Mail/Domain/first.ts', 'MailLine', 'MailLine'),
      user('src/Modules/Mail/Domain/second.ts', 'MailLine', 'MailLine')
    ]
    expect(keysOf(all)).toEqual([])
  })

  it('reports any interface exported beside a class, read or not', () => {
    const file = 'src/Modules/Mail/Application/MailService.ts'
    const all = [factsOf(file, 'export interface MailPorts {}\nexport class MailService {}\n')]
    expect(strayInterfaces(all)).toEqual([
      { key: `${file}#MailPorts`, reason: 'is exported beside a class' }
    ])
  })

  it('lets one stay where its own file name is taken in another case', () => {
    const all = [
      factsOf('src/Shared/Kernel/rowWindow.ts', 'export interface RowWindow {}\n'),
      user('src/Shared/Kernel/first.ts', 'RowWindow', 'rowWindow'),
      user('src/Shared/Kernel/second.ts', 'RowWindow', 'rowWindow')
    ]
    expect(keysOf(all)).toEqual([])
  })

  it('leaves a module surface and a component alone', () => {
    const surface = 'src/Modules/Mail/index.ts'
    const all = [
      factsOf(surface, 'export interface MailModule {}\n'),
      factsOf(
        'src/Modules/Mail/Renderer/MailRow.vue',
        '<script lang="ts">\nexport interface Row {}\n</script>'
      ),
      user('src/App/MainProcess/Mail/first.ts', 'MailModule', 'index'),
      user('src/App/MainProcess/Mail/second.ts', 'MailModule', 'index')
    ]
    expect(keysOf(all)).toEqual([])
  })
})
