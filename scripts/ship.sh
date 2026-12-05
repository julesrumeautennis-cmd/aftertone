#!/usr/bin/env bash
set -euo pipefail

title="${1:?usage: scripts/ship.sh <title> <pull-request-body-file>}"
body_file="${2:?supply a pull request body file}"
branch="$(git branch --show-current)"
if [[ -z "$branch" || "$branch" == "main" ]]; then
  echo "Use a feature branch based on origin/main." >&2
  exit 1
fi

npm run lint && npm run typecheck && npm test && npm run build
git add -A
if ! git diff --cached --quiet; then
  git commit -m "$title"
fi
git push -u origin "$branch"
if ! gh pr view "$branch" --json number >/dev/null 2>&1; then
  gh pr create --base main --head "$branch" --title "$title" --body-file "$body_file"
fi
gh pr merge "$branch" --auto --squash
