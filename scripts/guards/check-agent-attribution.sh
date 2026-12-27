#!/bin/bash
# Guard: prevent agent attribution in commits and PRs
# Checks for "Co-Authored-By", "Generated with", or similar patterns

set -e

PATTERNS=(
  "Co-Authored-By:"
  "Generated with"
  "🤖"
  "Claude Code"
  "GitHub Copilot"
  "Co-authored-by:"
)

# Check commit message if in a git repo
if git rev-parse --git-dir > /dev/null 2>&1; then
  COMMIT_MSG=$(git log -1 --pretty=%B 2>/dev/null || echo "")

  for pattern in "${PATTERNS[@]}"; do
    if echo "$COMMIT_MSG" | grep -qi "$pattern"; then
      echo "❌ ERROR: Commit message contains agent attribution: '$pattern'"
      echo "   Agent attribution is not allowed in commits or PRs."
      echo "   Please remove any references to AI assistants from your commit message."
      exit 1
    fi
  done
fi

# Check PR body if gh CLI is available and we're in a PR branch
if command -v gh &> /dev/null && git rev-parse --git-dir > /dev/null 2>&1; then
  PR_NUMBER=$(gh pr view --json number -q .number 2>/dev/null || echo "")

  if [ -n "$PR_NUMBER" ]; then
    PR_BODY=$(gh pr view "$PR_NUMBER" --json body -q .body 2>/dev/null || echo "")

    for pattern in "${PATTERNS[@]}"; do
      if echo "$PR_BODY" | grep -qi "$pattern"; then
        echo "❌ ERROR: PR body contains agent attribution: '$pattern'"
        echo "   Agent attribution is not allowed in commits or PRs."
        echo "   Please remove any references to AI assistants from your PR description."
        exit 1
      fi
    done
  fi
fi

exit 0