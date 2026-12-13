// D70: fails on a folder under src/ holding more than 40 files directly, and on a
// file in an App root beyond the ones the sign-off names. Read from git, so an
// untracked file counts as soon as it is created and an ignored one never does.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  MOST_FILES_PER_FOLDER,
  crowdedFolders,
  folderSizes,
  strayRootFiles
} from './lib/folderLimits.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'src'],
  { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
)
  .split('\0')
  .filter((file) => file && existsSync(join(root, file)))

const crowded = crowdedFolders(files)
const strays = strayRootFiles(files)
if (crowded.length || strays.length) {
  console.error(`\nfolders: ${crowded.length + strays.length} finding(s)\n`)
  for (const { folder, count } of crowded)
    console.error(
      `  ✗ ${folder} holds ${count} files directly; the cap is ${MOST_FILES_PER_FOLDER}`
    )
  for (const file of strays)
    console.error(`  ✗ ${file} sits in an App root; move it into its concern's folder`)
  console.error('')
  process.exit(1)
}

const [largest, size] = [...folderSizes(files)].sort((first, second) => second[1] - first[1])[0]
console.log(
  `folders: ${files.length} files under src/, the largest folder (${largest}) holds ${size} — clean`
)
