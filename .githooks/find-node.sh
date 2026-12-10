# Sourced by each hook. Puts a usable `node` on PATH or stops the hook: a hook
# that cannot find Node must refuse, never pass by skipping its checks.
# Editors, GUIs and agent shells often start git with no Node on PATH, so nvm is
# tried before giving up.

if ! command -v node >/dev/null 2>&1; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh" >/dev/null 2>&1
    # .nvmrc first; a machine with only a newer Node falls back to its default.
    nvm use --silent >/dev/null 2>&1 || nvm use --silent default >/dev/null 2>&1
  fi
fi

if ! command -v node >/dev/null 2>&1; then
  echo "" >&2
  echo "  $HOOK_NAME: no Node on PATH, and nvm did not provide one." >&2
  echo "  Install Node 22.18+ (see .nvmrc), or commit from a shell that has it." >&2
  echo "  The hook refuses rather than skip its checks." >&2
  echo "" >&2
  exit 1
fi

if [ ! -d node_modules/eslint ]; then
  echo "" >&2
  echo "  $HOOK_NAME: dependencies are not installed here. Run \`npm ci\`." >&2
  echo "" >&2
  exit 1
fi
