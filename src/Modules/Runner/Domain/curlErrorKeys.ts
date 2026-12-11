// Catalogue keys for why a curl snippet is not run, resolved at each use.
export const CURL_ERROR_KEYS = {
  'not-curl': 'runner.curl.notCurl',
  'shell-syntax': 'runner.curl.shellSyntax',
  'several-commands': 'runner.curl.severalCommands',
  'unclosed-quote': 'runner.curl.unclosedQuote'
} as const
