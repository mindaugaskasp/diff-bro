import { curlArgs } from '../Curl/curlArgs'
import type { CurlRefusal } from '../Curl/CurlRefusal'
import type { Invocation } from './Invocation'
import type { Language } from '../Language/Language'

const CURL_ARGS = ['--no-progress-meter']
// Unbuffered, and the program read from stdin.
const PYTHON_ARGS = ['-u', '-']

// Without an opening tag, php echoes its input instead of running it.
function phpCode(code: string): string {
  return code.trimStart().startsWith('<?') ? code : `<?php\n${code}`
}

export function invocationFor(language: Language, code: string): Invocation | CurlRefusal {
  if (language === 'php') return { args: [], stdin: phpCode(code) }
  if (language === 'python') return { args: [...PYTHON_ARGS], stdin: code }
  const args = curlArgs(code)
  return Array.isArray(args) ? { args: [...CURL_ARGS, ...args], stdin: '' } : args
}
