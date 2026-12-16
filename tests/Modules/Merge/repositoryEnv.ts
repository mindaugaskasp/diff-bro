// A fixture repository's git must never see the GIT_DIR a git hook (or a worktree) exports.
export function repositoryEnv(author: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))
  return { ...Object.fromEntries(inherited), ...author }
}
