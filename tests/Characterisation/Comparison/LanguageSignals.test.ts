import { describe, expect, it } from 'vitest'
import { detectSnippetLanguage, languageForName } from './languageSubject'

// Each sample trips one signal and no other, written with doubled spaces
// and long names so that a rule loosened or tightened by one character
// reads it differently.
type Samples = readonly (readonly [expected: string, text: string])[]

// Every sample that reads as something else, so that one run names them all.
const expectAll = (samples: Samples): void => {
  const misread = samples
    .map(([expected, text]) => ({ text, expected, told: detectSnippetLanguage(text) }))
    .filter((sample) => sample.told !== sample.expected)
  expect(misread).toEqual([])
}

const HTML_TAGS = [
  'head',
  'body',
  'div',
  'span',
  'script',
  'style',
  'link',
  'meta',
  'title',
  'section',
  'article',
  'nav',
  'header',
  'footer',
  'main',
  'button',
  'form',
  'input'
]

const DOCKER_INSTRUCTIONS = [
  'RUN',
  'CMD',
  'COPY',
  'ADD',
  'ENV',
  'WORKDIR',
  'ENTRYPOINT',
  'EXPOSE',
  'ARG',
  'LABEL',
  'USER',
  'VOLUME',
  'HEALTHCHECK',
  'SHELL',
  'STOPSIGNAL',
  'ONBUILD',
  'MAINTAINER'
]

describe('what is looked at', () => {
  it('is the text trimmed, and nothing for what is no text', () => {
    expectAll([
      ['plaintext', ''],
      ['plaintext', ' \n\t '],
      ['sql', '\n\n  SELECT 1  \n']
    ])
    expect(detectSnippetLanguage(null)).toBe('plaintext')
    expect(detectSnippetLanguage(undefined)).toBe('plaintext')
    expect(detectSnippetLanguage(42)).toBe('plaintext')
  })

  it('is the first fifty thousand characters alone', () => {
    expect(detectSnippetLanguage(`${'x'.repeat(50_001)}\n# Title`)).toBe('plaintext')
    expect(detectSnippetLanguage(`${'x'.repeat(49_990)}\n# Title`)).toBe('markdown')
    expect(detectSnippetLanguage(`${' '.repeat(50_000)}SELECT 1`)).toBe('plaintext')
  })
})

describe('a link, JSON and a diagram, which are told first', () => {
  it('takes a link to a Claude conversation for one', () => {
    expectAll([
      ['claude', 'https://claude.ai/chat/0f1e2d3c-4b5a-6978-8695-a4b3c2d1e0f9'],
      ['plaintext', 'https://example.com/chat/0f1e2d3c-4b5a-6978-8695-a4b3c2d1e0f9']
    ])
  })

  it('takes text for JSON only where it opens like JSON and parses', () => {
    expectAll([
      ['json', '[1, 2]'],
      ['json', '{"a":1}'],
      ['plaintext', '"just a string"'],
      ['plaintext', '12'],
      ['plaintext', '{a: 1,}'],
      ['plaintext', '[1, 2'],
      ['mermaid', 'graph TD\n  A --> B']
    ])
  })
})

describe('a shebang', () => {
  it('names its interpreter on the first line, and only there', () => {
    expectAll([
      ['python', '#!/usr/bin/python'],
      ['python', '#!/usr/bin/env python3.11'],
      ['php', '#!/usr/bin/php'],
      ['javascript', '#!/usr/bin/env node'],
      ['shell', '#!/bin/sh\npython node php'],
      ['shell', '#!/bin/zsh']
    ])
  })

  it('is read by whole words', () => {
    expectAll([
      ['shell', '#!/usr/bin/env pythonic'],
      ['shell', '#!/usr/bin/mypython'],
      ['shell', '#!/usr/bin/env nodemon'],
      ['shell', '#!/usr/bin/env xnode'],
      ['shell', '#!/usr/bin/phpx'],
      ['shell', '#!/usr/bin/xphp'],
      ['plaintext', 'x #!/usr/bin/python']
    ])
  })
})

describe('a command, markup and configuration', () => {
  it('takes a line that starts with curl and an argument for a request', () => {
    expectAll([
      ['curl', 'curl  https://example.com'],
      ['curl', 'curl.exe -s x'],
      ['plaintext', 'curl'],
      ['plaintext', 'curl.exe'],
      ['plaintext', 'curly braces'],
      ['plaintext', 'xcurl -s x'],
      ['plaintext', 'see curl -s x']
    ])
  })

  it('takes an open tag for PHP, outside text shaped like JSON', () => {
    expectAll([
      ['php', 'text <?= $x ?>'],
      ['php', '<?PHP echo 1;'],
      ['plaintext', '<?phpx echo 1;'],
      ['plaintext', '{"a": "<?php"'],
      ['plaintext', '["<?= x"']
    ])
  })

  it('takes an XML declaration, a tag pair or a self-closing tag for XML', () => {
    expectAll([
      ['xml', '<?XML version="1.0"?>'],
      ['plaintext', '<?xmlfoo ?>'],
      ['plaintext', 'x <?xml version="1.0"?>'],
      ['xml', '<a></a>'],
      ['xml', '<ns:a-b  x="1">\n text \n</ns:a-b  >'],
      ['xml', '<a:b-c x="1"/>'],
      ['xml', '<a/>'],
      ['plaintext', '<a></b>'],
      ['plaintext', '<a b>'],
      ['plaintext', 'x <a>1</a>'],
      ['plaintext', 'x <a/>']
    ])
  })

  it('takes a doctype, an html element or a tag only HTML has for HTML', () => {
    expectAll([
      ['html', '<!doctype  html>'],
      ['html', 'x <!DOCTYPE\nhtml>'],
      ['plaintext', '<!doctypehtml>'],
      ['html', '<html>'],
      ['html', 'x <HTML lang="en">'],
      ['plaintext', '<htmlx>'],
      ['plaintext', '<divider>'],
      ['plaintext', '["<div>"']
    ])
    for (const tag of HTML_TAGS) expectAll([['html', `text <${tag} x`]])
  })

  it('takes FROM as the first real line, with an instruction on a line of its own, for a Dockerfile', () => {
    expectAll([
      ['dockerfile', '# comment\n\n  FROM  node:20\nRUN x'],
      ['dockerfile', 'from a\nrun x'],
      ['plaintext', 'FROM node:20'],
      ['plaintext', 'FROM node:20\nfoo'],
      ['plaintext', 'FROM\nRUN x'],
      ['plaintext', 'FROMx node\nRUN x'],
      ['plaintext', 'FROM a\nRUNNER x'],
      ['plaintext', 'FROM a\n  x RUN y'],
      ['plaintext', 'x\nFROM a\nRUN y']
    ])
    for (const instruction of DOCKER_INSTRUCTIONS) {
      expectAll([['dockerfile', `FROM a\n${instruction} x`]])
    }
  })

  it('takes an at-rule or a rule with a declaration for CSS, unless a word of code is there', () => {
    expectAll([
      ['css', '@charset "utf-8";'],
      ['css', 'x @MEDIA y'],
      ['plaintext', '@mediator x'],
      ['css', 'a{b:c}'],
      ['css', '.card-x  {  color-x  :  red  ;  }'],
      ['css', 'x: 1;  #id { a: b }'],
      ['css', ':root { a: b }'],
      ['plaintext', '* { a: b }'],
      ['plaintext', 'a { b }'],
      ['css', 'a { b: }'],
      ['plaintext', 'a { : b }'],
      ['plaintext', 'return\n.a { color: red; }'],
      ['plaintext', 'def\n@media x'],
      ['javascript', '.a { color: red; } =>']
    ])
  })

  it('takes a statement keyword at the very start for SQL', () => {
    expectAll([
      ['sql', 'SELECT 1'],
      ['sql', 'insert  into t'],
      ['sql', 'UPDATE t'],
      ['sql', 'delete  from t'],
      ['sql', 'CREATE  TABLE t'],
      ['sql', 'create index i'],
      ['sql', 'create view v'],
      ['sql', 'create database d'],
      ['sql', 'ALTER  TABLE t'],
      ['sql', 'DROP  TABLE t'],
      ['sql', 'drop index i'],
      ['sql', 'drop view v'],
      ['sql', 'drop database d'],
      ['sql', 'WITH  recent  AS (x)'],
      ['plaintext', 'SELECTED items'],
      ['plaintext', 'x SELECT 1'],
      ['plaintext', 'INSERT x'],
      ['plaintext', 'DELETE x'],
      ['plaintext', 'CREATE x'],
      ['plaintext', 'ALTER x'],
      ['plaintext', 'DROP x'],
      ['plaintext', 'WITH x ASK'],
      ['plaintext', 'INSERTINTO t'],
      ['plaintext', 'WITHx AS']
    ])
  })
})

describe('a programming language', () => {
  it('takes a package line, or a func beside something only Go writes, for Go', () => {
    expectAll([
      ['go', '// c\npackage  main'],
      ['plaintext', 'package'],
      ['plaintext', 'x package main'],
      ['go', 'func  (recv  *pkg.Type)  Name  (\nx := 1'],
      ['go', 'func Name(\nimport  ('],
      ['go', 'func Name(\nfmt.Println'],
      ['plaintext', 'func Name('],
      ['plaintext', 'x := 1\nimport (\nfmt.Println'],
      ['plaintext', 'func\nx := 1'],
      ['plaintext', 'funcName(\nx := 1']
    ])
  })

  it('takes fn, let mut, a macro or a path import for Rust', () => {
    expectAll([
      ['rust', 'fn  name  <T, U>  ('],
      ['rust', 'fn name('],
      ['plaintext', 'fn'],
      ['plaintext', 'fn name'],
      ['plaintext', 'xfn name('],
      ['rust', 'let  mut  name'],
      ['javascript', 'let mutable x'],
      ['rust', 'x println!'],
      ['rust', 'panic!("x")'],
      ['rust', 'vec![1]'],
      ['rust', 'format!("x")'],
      ['plaintext', 'xprintln!'],
      ['rust', 'use  std::io'],
      ['plaintext', 'use std'],
      ['plaintext', 'user std::io']
    ])
  })

  it('takes a declaration behind a modifier, a java import, or its print and main for Java', () => {
    expectAll([
      ['java', 'public  static  final  abstract  class  Name'],
      ['java', 'private interface A'],
      ['java', 'protected enum E'],
      ['plaintext', 'class Name'],
      ['plaintext', 'publicclass Name'],
      ['plaintext', 'public class'],
      ['java', 'import  java.util'],
      ['plaintext', 'import javax.swing'],
      ['java', 'System.out.print'],
      ['java', 'public  static  void  main  ('],
      ['java', 'public static void main(']
    ])
  })

  it('takes what only PHP writes for PHP, before the languages it resembles', () => {
    expectAll([
      ['php', '$obj->run($x);'],
      ['php', '$obj->  run()  ,  \n// done'],
      ['plaintext', '$obj -> run($x);'],
      ['php', '$obj->run($x)'],
      ['plaintext', '$obj->run'],
      ['plaintext', 'obj->run($x);'],
      ['php', 'namespace  App\\Models  ;'],
      ['plaintext', 'x\n  namespace App;'],
      ['plaintext', 'namespace App'],
      ['php', 'use  App\\Models\\User  as  Alias  ;'],
      ['php', 'use App\\X;'],
      ['plaintext', 'x\n  use App\\X;'],
      ['plaintext', 'use App;'],
      ['php', 'public  static  function run'],
      ['php', 'x protected  readonly  static  $name  ;'],
      ['php', 'private ?Type\\Name$name;'],
      ['plaintext', 'public functional'],
      ['plaintext', 'private $name'],
      ['php', "\t include_once 'a.php';"],
      ['php', 'require_once x;'],
      ['plaintext', 'require_onces x;'],
      ['plaintext', 'x require_once y;'],
      ['plaintext', 'require_once y'],
      ['php', '  "key"  =>'],
      ['php', "'k'=> 1"],
      ['javascript', 'x "key" => 1'],
      ['javascript', '"key\' => 1']
    ])
  })

  it('takes two statements that assign to a sigil name for PHP, last of all', () => {
    expectAll([
      ['php', "$alpha  = 1;\n$beta['k']  ?= 2;  "],
      ['php', '$a=1;\n$_b=2;'],
      ['plaintext', '$alpha = 1;'],
      ['plaintext', '$a == 1;\n$b == 2;'],
      ['plaintext', '$a = 1\n$b = 2'],
      ['plaintext', ' $a = 1;\n $b = 2;'],
      ['plaintext', '$a = 1;\n$b = 2;\n$a.find(x)'],
      ['plaintext', '$a = 1;\n$b = 2;\n$a.b.c'],
      ['php', '$a = 1;\n$b = 2;\na.find(x)'],
      ['markdown', '# Notes\n$a = 1;\n$b = 2;']
    ])
  })

  it('takes the syntax of types for TypeScript', () => {
    expectAll([
      ['typescript', 'interface  Name  <T, U>  {'],
      ['typescript', 'interface N{'],
      ['plaintext', 'interface Name'],
      ['typescript', 'type  Name  = 1'],
      ['typescript', 'type N=1'],
      ['plaintext', 'type Name'],
      ['typescript', 'enum  Color  {'],
      ['typescript', 'enum C{'],
      ['plaintext', 'enum Color'],
      ['typescript', 'import  type X'],
      ['plaintext', 'import typed'],
      ['typescript', 'x:  string  ;'],
      ['typescript', '(a:number)'],
      ['plaintext', 'count: number of files'],
      ['typescript', 'x as  const'],
      ['typescript', 'y as  Item[]'],
      ['typescript', 'z as  Map<K, V>'],
      ['plaintext', 'same as before'],
      ['typescript', 'readonly  $name  :'],
      ['typescript', 'private name?'],
      ['plaintext', 'readonly name']
    ])
    for (const type of ['string', 'number', 'boolean', 'any', 'unknown', 'never', 'void']) {
      expectAll([['typescript', `name: ${type}]`]])
    }
    for (const type of ['string', 'number', 'boolean']) expectAll([['typescript', `x as ${type}`]])
  })

  it('takes a def, a class with a colon, the main guard, or an import beside a statement for Python', () => {
    expectAll([
      ['python', '  async  def  name  (a, b)  -> int:'],
      ['python', 'def f():'],
      ['plaintext', 'x def f():'],
      ['plaintext', 'def f()'],
      ['python', '  class  Name  (Base, Other)  :'],
      ['python', 'class A:'],
      ['plaintext', 'x class A:'],
      ['python', "if  __name__  ==  '__main__'  :"],
      ['python', 'if __name__=="__main__":'],
      ['plaintext', 'if __name__ == __main__:'],
      ['python', 'from  pkg.mod  import x\nvalue  = 1'],
      ['python', '  import  os\n  print  (x)'],
      ['python', 'import os\n@decorator'],
      ['python', 'import os\ndef x'],
      ['python', 'import os\nclass x'],
      ['plaintext', 'import os'],
      ['plaintext', 'x import os\ny = 1'],
      ['plaintext', 'x from a import b\ny = 1'],
      ['plaintext', 'value = 1\nprint(x)']
    ])
  })

  it('takes a declaration, an arrow, a function, the console, a module or an import for JavaScript', () => {
    expectAll([
      ['javascript', 'var  name'],
      ['javascript', 'let  {a}'],
      ['javascript', 'const  [a]'],
      ['plaintext', 'constant name'],
      ['plaintext', 'let  (a)'],
      ['javascript', 'x => y'],
      ['javascript', 'function  *  gen  ('],
      ['javascript', 'function('],
      ['plaintext', 'function name'],
      ['javascript', 'console.warn  (1)'],
      ['javascript', 'console.log(1)'],
      ['javascript', 'console.error(1)'],
      ['javascript', 'console.info(1)'],
      ['plaintext', 'console.debug(1)'],
      ['javascript', "require  (  'x')"],
      ['javascript', 'require("x")'],
      ['plaintext', 'require(x)'],
      ['javascript', 'module.exports'],
      ['plaintext', 'module.exportsx'],
      ['javascript', 'export  default 1'],
      ['javascript', 'export  {a}'],
      ['javascript', 'export class X'],
      ['javascript', 'export function'],
      ['plaintext', 'export name'],
      ['javascript', 'import x  from  "y"'],
      ['plaintext', "import x\nfrom 'y'"],
      ['plaintext', 'import x from y']
    ])
  })
})

describe('configuration, a script and prose', () => {
  it('takes a document marker, a Kubernetes key or two keys for YAML, unless braces are there', () => {
    expectAll([
      ['yaml', 'a\n---  \nb'],
      ['plaintext', 'a\n--- x\nb'],
      ['yaml', 'a.b-c: 1\n  d:'],
      ['plaintext', 'a: 1'],
      ['plaintext', 'a:1\nb:2'],
      ['plaintext', 'a: 1\nb: {x}'],
      ['plaintext', 'a: 1\nb: x;'],
      ['plaintext', 'a: 1\nb: x}']
    ])
    for (const key of [
      'apiVersion',
      'kind',
      'metadata',
      'spec',
      'containers',
      'replicas',
      'selector'
    ]) {
      expectAll([
        ['yaml', `  ${key}: {x}`],
        ['plaintext', `x ${key}: {x}`]
      ])
    }
  })

  it('takes a block it closes, a case, an export or an echo of a variable for a shell script', () => {
    expectAll([
      ['shell', '  if  [ -f x ]  ;  then\n  x\n  fi'],
      ['shell', 'elif x; then\nfi'],
      ['plaintext', 'if x; then\nx'],
      ['plaintext', 'if x then\nfi'],
      ['plaintext', 'x if y; then\nfi'],
      ['shell', '  for  i in 1  ;  do\n  x\n  done'],
      ['plaintext', 'for i in 1; do\nx'],
      ['plaintext', 'for i in 1 do\ndone'],
      ['shell', '  case  $x  in'],
      ['plaintext', 'case in'],
      ['plaintext', 'x case y in'],
      ['shell', '  export  NAME=1'],
      ['plaintext', 'x export NAME=1'],
      ['plaintext', 'export NAME'],
      ['shell', "echo  'a' ${b}"],
      ['shell', 'echo $x'],
      ['shell', 'echo "a" $b'],
      ['plaintext', 'echo hi $x'],
      ['plaintext', 'echo "a" $'],
      ['plaintext', 'xecho "a" $b']
    ])
  })

  it('takes a fence, a heading or a link, or two weaker marks together, for Markdown', () => {
    expectAll([
      ['markdown', 'x\n```\ny'],
      ['plaintext', 'x ``` y'],
      ['markdown', '###### h'],
      ['markdown', 'x\n#  h'],
      ['plaintext', '#hashtag'],
      ['plaintext', '####### seven'],
      ['plaintext', 'x # h'],
      ['markdown', 'see [a](b)'],
      ['plaintext', 'see [](b)'],
      ['plaintext', 'see [a]()'],
      ['markdown', '- a\n> b'],
      ['markdown', '1. a\n* b'],
      ['markdown', '+ a\n22.  b'],
      ['plaintext', '- a\n- b'],
      ['plaintext', '> a'],
      ['plaintext', '1. a'],
      ['plaintext', '-a\n>b'],
      ['plaintext', 'x - a\nx > b'],
      ['plaintext', '1.a\n*b']
    ])
  })
})

describe('the language of every extension', () => {
  it('is the one the editor colours it as', () => {
    const named: Record<string, string> = {
      js: 'javascript',
      mjs: 'javascript',
      cjs: 'javascript',
      ts: 'typescript',
      tsx: 'typescript',
      jsx: 'javascript',
      json: 'json',
      har: 'json',
      map: 'json',
      webmanifest: 'json',
      css: 'css',
      scss: 'scss',
      html: 'html',
      vue: 'html',
      md: 'markdown',
      py: 'python',
      rs: 'rust',
      go: 'go',
      java: 'java',
      c: 'c',
      h: 'c',
      cpp: 'cpp',
      hpp: 'cpp',
      cs: 'csharp',
      sh: 'shell',
      yml: 'yaml',
      yaml: 'yaml',
      xml: 'xml',
      sql: 'sql',
      ini: 'ini',
      toml: 'ini'
    }
    for (const [extension, language] of Object.entries(named)) {
      expect(languageForName(`file.${extension}`), extension).toBe(language)
    }
  })
})
