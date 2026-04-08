# actions-git-branch

A GitHub Action that replicates classic branch-protection rules as transparent, version-controlled workflow configuration. Instead of managing GitHub's scattered settings toggles, simply require this workflow job to pass.

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `allow_merge_commits` | No | `true` | When set to `false`, the action fails if the PR branch contains any merge commits that are not already present in the common ancestor with the target branch. |
| `ensure_up_to_date` | No | `false` | When set to `true`, the action fails if the target branch has commits that have not yet been merged into the PR branch (i.e. the branch is "behind"). |
| `token` | No | `${{ github.token }}` | GitHub token used to authenticate API requests. |

## Outputs

| Output | Description |
|---|---|
| `merge_commits` | Newline-separated list of merge commit SHAs found in the PR branch. Empty if none were found. |
| `is_up_to_date` | `"true"` if the PR branch is up to date with the target branch, `"false"` otherwise. |

## Usage

Add the action to a workflow that runs on `pull_request` events. Configure the inputs to match the branch-protection rules you want to enforce.

```yaml
name: Branch Checks

on:
  pull_request:
    branches: [main]

jobs:
  branch-checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          # Fetch enough history for merge-base calculation and commit range checks.
          fetch-depth: 0

      - uses: RichDom2185/actions-git-branch@main
        with:
          # Disallow merge commits in the PR branch (mirrors the "Require linear history"
          # branch protection rule).
          allow_merge_commits: false

          # Require the PR branch to be up to date with the target branch before merging
          # (mirrors the "Require branches to be up to date before merging" rule).
          ensure_up_to_date: true
```

## Why?

GitHub's branch protection settings live in the GitHub UI and are not stored alongside your code. This makes it hard to:

- **Review** protection changes via pull requests
- **Audit** what changed and when
- **Replicate** settings across forks or new repositories

By encoding the same rules in a workflow file, the configuration becomes:

- Version-controlled and code-reviewed like any other file
- Easily shared, copied, and modified
- Visible to every contributor without needing admin access

## Development

```bash
# Install dependencies
npm install

# Type-check
npm run lint

# Run tests
npm test

# Build bundled dist/index.js (required before committing changes)
npm run build
```
