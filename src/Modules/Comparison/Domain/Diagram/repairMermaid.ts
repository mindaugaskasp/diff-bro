import { stripMermaidFence } from './stripMermaidFence'

// Each rule only undoes a paste substitution, so it is safe to run on text unasked.
const REPAIRS: readonly (readonly [RegExp, string])[] = [
  [/[  -  ]/gu, ' '],
  [/[—–](?=>)/gu, '--'],
  [/(?<=<)[—–]/gu, '--'],
  [/→/gu, '-->'],
  [/←/gu, '<--'],
  [/[“”]/gu, '"'],
  [/[‘’]/gu, "'"],
  [/[ \t]+$/gmu, ''],
  [/^(?:[ \t]*\n)+/gu, ''],
  [/(?:\n[ \t]*)+$/gu, '']
]

const ZERO_WIDTH = /[​-‍﻿]/gu

// Pasted Mermaid with the damage of rich-text tooling undone.
export function repairMermaid(text: unknown): string {
  const source = (typeof text === 'string' ? text : '')
    .replaceAll(ZERO_WIDTH, '')
    .replaceAll(/\r\n?/gu, '\n')
  return REPAIRS.reduce(
    (repaired, [damage, original]) => repaired.replaceAll(damage, original),
    stripMermaidFence(source)
  )
}
