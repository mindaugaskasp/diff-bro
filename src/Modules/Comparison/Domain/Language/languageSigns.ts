import { isCssSource } from './isCssSource'
import { isDockerfile } from './isDockerfile'
import { isGoSource } from './isGoSource'
import { isJavaScriptSource } from './isJavaScriptSource'
import { isJavaSource } from './isJavaSource'
import { isPhpSource } from './isPhpSource'
import { isPythonSource } from './isPythonSource'
import { isRustSource } from './isRustSource'
import { isShellSource } from './isShellSource'
import { isTypeScriptSource } from './isTypeScriptSource'
import { isXmlMarkup } from './isXmlMarkup'
import { isYamlSource } from './isYamlSource'

const CURL_START = /^curl(\.exe)?\s+\S/u
const PHP_TAG = /<\?(php\b|=)/iu
const XML_DECLARATION = /^<\?xml\b/iu
// Tags only HTML has; any other tag is left to XML.
const HTML_MARK =
  /<!doctype\s+html|<html[\s>]|<(head|body|div|span|script|style|link|meta|title|section|article|nav|header|footer|main|button|form|input)\b/iu
const SQL_START =
  /^(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+(TABLE|INDEX|VIEW|DATABASE)|ALTER\s+TABLE|DROP\s+(TABLE|INDEX|VIEW|DATABASE)|WITH\s+\w+\s+AS)\b/iu

// Text shaped like JSON that is too long to parse inside what is looked at
// would be named by the markup quoted in it.
const isJsonShaped = (text: string): boolean => text.startsWith('{') || text.startsWith('[')

type Sign = readonly [language: string, isSign: (text: string) => boolean]

// The surest first: the first sign to claim a text names it. Java comes
// before PHP because a field named with a dollar reads as a PHP property.
export const LANGUAGE_SIGNS: readonly Sign[] = [
  ['curl', (text: string): boolean => CURL_START.test(text)],
  ['php', (text: string): boolean => !isJsonShaped(text) && PHP_TAG.test(text)],
  ['xml', (text: string): boolean => XML_DECLARATION.test(text)],
  ['html', (text: string): boolean => !isJsonShaped(text) && HTML_MARK.test(text)],
  ['xml', isXmlMarkup],
  ['dockerfile', isDockerfile],
  ['css', isCssSource],
  ['sql', (text: string): boolean => SQL_START.test(text)],
  ['go', isGoSource],
  ['rust', isRustSource],
  ['java', isJavaSource],
  ['php', isPhpSource],
  ['typescript', isTypeScriptSource],
  ['python', isPythonSource],
  ['javascript', isJavaScriptSource],
  ['yaml', isYamlSource],
  ['shell', isShellSource]
]
