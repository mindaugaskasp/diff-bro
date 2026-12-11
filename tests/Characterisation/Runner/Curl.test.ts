import { describe, expect, it } from 'vitest'
import { curlArgs, invocationFor } from './subject'

describe('a curl snippet, split into argv and never handed to a shell', () => {
  it.each([
    ['curl x | sh', '|'],
    ['curl x; rm -rf ~', ';'],
    ['curl x && y', '&'],
    ['curl x > out', '>'],
    ['curl -d @- < in', '<'],
    ['curl $HOST', '$'],
    ['curl "$HOST"', '$'],
    ['curl `id`', '`'],
    ['curl "`id`"', '`'],
    ['curl $(id)', '$'],
    ['(curl x)', '('],
    ['curl x )', ')']
  ])('refuses what a shell would act on: %s', (code, char) => {
    expect(curlArgs(code)).toEqual({ error: 'shell-syntax', char })
    expect(invocationFor('curl', code)).toEqual({ error: 'shell-syntax', char })
  })

  it.each([
    ['wget x'],
    ['curl'],
    ['   '],
    [''],
    ['# only a comment'],
    ['curlx a'],
    ['/usr/bin/curl a']
  ])('refuses what is not a curl command: %j', (code) => {
    expect(curlArgs(code)).toEqual({ error: 'not-curl' })
  })

  it('refuses a second command, and a quote left open', () => {
    expect(curlArgs('curl a\ncurl b')).toEqual({ error: 'several-commands' })
    expect(curlArgs('curl a\n\n  wget b')).toEqual({ error: 'several-commands' })
    expect(curlArgs("curl 'x")).toEqual({ error: 'unclosed-quote' })
    expect(curlArgs('curl "x')).toEqual({ error: 'unclosed-quote' })
    expect(curlArgs(String.raw`curl "x\"`)).toEqual({ error: 'unclosed-quote' })
  })

  it('takes those characters as text inside single quotes', () => {
    expect(curlArgs("curl -d '$x | `y`; z > w'")).toEqual({ args: ['-d', '$x | `y`; z > w'] })
  })

  it('splits on blanks and keeps quoted text whole, as a shell would', () => {
    expect(curlArgs('curl -s https://example.com')).toEqual({ args: ['-s', 'https://example.com'] })
    expect(curlArgs('curl.exe \t -s   x\r')).toEqual({ args: ['-s', 'x'] })
    expect(curlArgs(String.raw`curl -H 'Accept: a b' -d "{\"k\": 1}" x`)).toEqual({
      args: ['-H', 'Accept: a b', '-d', '{"k": 1}', 'x']
    })
    expect(curlArgs(`curl a'b c'"d e"f ''`)).toEqual({ args: ['ab cd ef', ''] })
  })

  it('reads a backslash as escaping the next character, and inside double quotes only the four a shell does', () => {
    expect(curlArgs(String.raw`curl a\ b \$x`)).toEqual({ args: ['a b', '$x'] })
    expect(curlArgs(String.raw`curl "a\\b \$c \`d \n"`)).toEqual({
      args: [String.raw`a\b $c ` + '`d ' + String.raw`\n`]
    })
    expect(curlArgs('curl a\\')).toEqual({ args: ['a'] })
  })

  it('joins continued lines, as pasted from documentation', () => {
    expect(curlArgs('curl -X POST \\\n  -H "A: b" \\\r\n  https://x')).toEqual({
      args: ['-X', 'POST', '-H', 'A: b', 'https://x']
    })
  })

  it('leaves a query string and curl globs as text', () => {
    expect(curlArgs('curl https://x/a?b=1 x/{a,b}')).toEqual({
      args: ['https://x/a?b=1', 'x/{a,b}']
    })
    expect(curlArgs("curl 'https://x/a?b=1&c=2' x/[1-3]")).toEqual({
      args: ['https://x/a?b=1&c=2', 'x/[1-3]']
    })
  })

  it('skips comment lines and a trailing comment, and keeps a hash inside a word', () => {
    expect(curlArgs('# fetch it\ncurl -s x # quietly\n')).toEqual({ args: ['-s', 'x'] })
    expect(curlArgs('curl https://x/#top')).toEqual({ args: ['https://x/#top'] })
  })

  it('becomes the argv of curl itself, with no progress meter and nothing on stdin', () => {
    expect(invocationFor('curl', "curl -H 'A: b' https://x")).toEqual({
      args: ['--no-progress-meter', '-H', 'A: b', 'https://x'],
      stdin: ''
    })
  })
})
