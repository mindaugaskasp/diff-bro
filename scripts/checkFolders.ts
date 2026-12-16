// D70: fails on a folder under src/ holding more than 40 files directly, and on a
// file in an App root beyond the ones the sign-off names. Read from git, so an
// untracked file counts as soon as it is created and an ignored one never does.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { failWith } from './lib/failWith.ts'
import {
  MOST_FILES_PER_FOLDER,
  crowdedFolders,
  folderSizes,
  strayRootFiles
} from './lib/folderLimits.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'src'],
  { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
)
  .split('\0')
  .filter((file) => file && existsSync(join(root, file)))

const findings = [
  ...crowdedFolders(files).map(
    ({ folder, count }) =>
      `${folder} holds ${String(count)} files directly; the cap is ${String(MOST_FILES_PER_FOLDER)}`
  ),
  ...strayRootFiles(files).map(
    (file) => `${file} sits in an App root; move it into its concern's folder`
  )
]
failWith(`folders: ${String(findings.length)} finding(s)`, findings)

const [largest = '', size = 0] =
  [...folderSizes(files)].toSorted((first, second) => second[1] - first[1]).at(0) ?? []
console.log(
  `folders: ${String(files.length)} files under src/, the largest folder (${largest}) holds ${String(size)} — clean`
)
