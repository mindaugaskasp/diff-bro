import { beforeEach, describe, expect, it } from 'vitest'
import { MERMAID_KEYWORDS } from '../../../src/Modules/Comparison/renderer'
import { MONACO_RECORD, fakeMonaco, resetMonacoRecord } from './fakeMonaco'
import { type MermaidGrammar, registerMermaidLanguage, registeredGrammar } from './monacoSubject'

beforeEach(() => {
  resetMonacoRecord(['plaintext'])
})

const grammar = (): MermaidGrammar => {
  registerMermaidLanguage(fakeMonaco)
  return registeredGrammar('mermaid')
}

const ruleFor = (state: string, text: string): unknown[] | undefined =>
  grammar()
    .tokenizer[state]?.find(([pattern]) => pattern.exec(text)?.index === 0)
    ?.slice(1)

describe('registering Mermaid', () => {
  it('registers it once, however often it is asked', () => {
    registerMermaidLanguage(fakeMonaco)
    registerMermaidLanguage(fakeMonaco)
    expect(MONACO_RECORD.registered).toEqual(['mermaid'])
  })

  it('leaves a Mermaid Monaco already knows alone', () => {
    resetMonacoRecord(['mermaid'])
    registerMermaidLanguage(fakeMonaco)
    expect(MONACO_RECORD.registered).toEqual([])
    expect(MONACO_RECORD.grammars.size).toBe(0)
  })

  it('comments with %% and pairs its brackets and quotes', () => {
    registerMermaidLanguage(fakeMonaco)
    expect(MONACO_RECORD.configurations.get('mermaid')).toMatchInlineSnapshot(`
      {
        "autoClosingPairs": [
          {
            "close": "]",
            "open": "[",
          },
          {
            "close": ")",
            "open": "(",
          },
          {
            "close": "}",
            "open": "{",
          },
          {
            "close": """,
            "open": """,
          },
        ],
        "brackets": [
          [
            "[",
            "]",
          ],
          [
            "(",
            ")",
          ],
          [
            "{",
            "}",
          ],
        ],
        "comments": {
          "lineComment": "%%",
        },
        "surroundingPairs": [
          {
            "close": "]",
            "open": "[",
          },
          {
            "close": ")",
            "open": "(",
          },
          {
            "close": "}",
            "open": "{",
          },
          {
            "close": """,
            "open": """,
          },
        ],
      }
    `)
  })

  it('colours with the shared keyword list', () => {
    expect(grammar().keywords).toBe(MERMAID_KEYWORDS)
  })

  it('is the grammar it was', () => {
    registerMermaidLanguage(fakeMonaco)
    expect(MONACO_RECORD.grammars.get('mermaid')).toMatchInlineSnapshot(`
      {
        "defaultToken": "",
        "directions": [
          "TB",
          "TD",
          "BT",
          "RL",
          "LR",
        ],
        "keywords": [
          "flowchart",
          "graph",
          "sequenceDiagram",
          "classDiagram",
          "stateDiagram",
          "stateDiagram-v2",
          "erDiagram",
          "journey",
          "gantt",
          "pie",
          "quadrantChart",
          "requirementDiagram",
          "gitGraph",
          "mindmap",
          "timeline",
          "zenuml",
          "sankey-beta",
          "xychart-beta",
          "block-beta",
          "packet-beta",
          "architecture-beta",
          "kanban",
          "radar-beta",
          "C4Context",
        ],
        "structure": [
          "subgraph",
          "end",
          "direction",
          "participant",
          "actor",
          "note",
          "over",
          "left",
          "right",
          "of",
          "loop",
          "alt",
          "opt",
          "par",
          "and",
          "else",
          "rect",
          "critical",
          "break",
          "activate",
          "deactivate",
          "class",
          "state",
          "title",
          "section",
          "click",
          "call",
          "link",
          "style",
          "classDef",
          "linkStyle",
          "accTitle",
          "accDescr",
        ],
        "tokenizer": {
          "directive": [
            [
              /\\\\\\}%%/,
              "annotation",
              "@pop",
            ],
            [
              /\\[\\^\\}\\]\\+/,
              "annotation",
            ],
            [
              /\\\\\\}/,
              "annotation",
            ],
          ],
          "dstring": [
            [
              /\\[\\^"\\]\\+/,
              "string",
            ],
            [
              /"/,
              "string",
              "@pop",
            ],
          ],
          "nodeText": [
            [
              /\\[\\[\\(\\{\\]/,
              "@brackets",
              "@nodeText",
            ],
            [
              /\\[\\\\\\]\\)\\}\\]/,
              "@brackets",
              "@pop",
            ],
            [
              /"/,
              "string",
              "@dstring",
            ],
            [
              /\\[\\^\\[\\\\\\]\\(\\)\\{\\}"\\]\\+/,
              "string",
            ],
          ],
          "root": [
            [
              /%%\\\\\\{/,
              "annotation",
              "@directive",
            ],
            [
              /%%\\.\\*\\$/,
              "comment",
            ],
            [
              /"/,
              "string",
              "@dstring",
            ],
            [
              /'/,
              "string",
              "@sstring",
            ],
            [
              /\\\\\\|\\[\\^\\|\\]\\*\\\\\\|/,
              "string",
            ],
            [
              /\\[<xo\\]\\?\\(\\?:-\\{2,\\}\\|=\\{2,\\}\\|-\\\\\\.-\\+\\|-\\\\\\.\\|~\\{3,\\}\\)\\[>xo\\]\\?/,
              "operator",
            ],
            [
              /\\[\\[\\(\\{\\]/,
              {
                "next": "@nodeText",
                "token": "@brackets",
              },
            ],
            [
              /\\[\\\\\\]\\)\\}\\]/,
              "@brackets",
            ],
            [
              /\\\\d\\+\\(\\\\\\.\\\\d\\+\\)\\?/,
              "number",
            ],
            [
              /:::\\|\\[;,:&\\]/,
              "delimiter",
            ],
            [
              /\\[A-Za-z_\\]\\[\\\\w-\\]\\*/,
              {
                "cases": {
                  "@default": "identifier",
                  "@directions": "constant",
                  "@keywords": "keyword",
                  "@structure": "type",
                },
              },
            ],
          ],
          "sstring": [
            [
              /\\[\\^'\\]\\+/,
              "string",
            ],
            [
              /'/,
              "string",
              "@pop",
            ],
          ],
        },
      }
    `)
  })
})

describe('what the grammar reads', () => {
  it('reads a directive, a comment and an edge label', () => {
    expect(ruleFor('root', '%%{init: {}}%%')).toEqual(['annotation', '@directive'])
    expect(ruleFor('root', '%% a note')).toEqual(['comment'])
    expect(ruleFor('root', '|yes| B')).toEqual(['string'])
  })

  it('reads every kind of link as an operator', () => {
    for (const link of ['-->', '---', '-.->', '==>', 'o--o', '<-->', '~~~', '-.-'])
      expect(ruleFor('root', link), link).toEqual(['operator'])
  })

  it('opens a node’s text and closes it at the matching bracket', () => {
    expect(ruleFor('root', '[')).toEqual([{ token: '@brackets', next: '@nodeText' }])
    expect(ruleFor('nodeText', '(')).toEqual(['@brackets', '@nodeText'])
    expect(ruleFor('nodeText', '}')).toEqual(['@brackets', '@pop'])
    expect(ruleFor('nodeText', 'Start here')).toEqual(['string'])
  })

  it('reads numbers, delimiters and words', () => {
    expect(ruleFor('root', '3.14')).toEqual(['number'])
    expect(ruleFor('root', ':::')).toEqual(['delimiter'])
    expect(ruleFor('root', 'subgraph')?.[0]).toMatchObject({ cases: { '@keywords': 'keyword' } })
  })
})
