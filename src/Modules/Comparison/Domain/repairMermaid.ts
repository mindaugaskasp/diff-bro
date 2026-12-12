import { stripMermaidFence } from './stripMermaidFence'

// What a copy and paste does to a diagram, never its grammar. Each rule
// puts back the character another one replaced, which is why they are safe
// to run unasked on someone's text: a diagram that was simply wrong stays
// wrong. Only a dash shaped like an arrow is touched: an em dash inside a
// label is the author's writing.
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
