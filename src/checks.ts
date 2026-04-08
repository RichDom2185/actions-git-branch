import * as exec from '@actions/exec';

/**
 * Runs a git command and returns its trimmed stdout.
 * Throws if the command exits with a non-zero status.
 */
export async function gitOutput(args: string[]): Promise<string> {
  let stdout = '';
  await exec.exec('git', args, {
    listeners: {
      stdout: (data: Buffer) => {
        stdout += data.toString();
      },
    },
    silent: true,
  });
  return stdout.trim();
}

/**
 * Returns the merge-base commit SHA between `headSha` and `origin/<baseBranch>`.
 */
export async function getMergeBase(
  baseBranch: string,
  headSha: string
): Promise<string> {
  return gitOutput(['merge-base', headSha, `origin/${baseBranch}`]);
}

/**
 * Returns the list of merge commit SHAs that are reachable from `headSha` but
 * not from `mergeBase` (i.e., commits unique to the PR branch).
 *
 * A merge commit is any commit with more than one parent.
 */
export async function findMergeCommits(
  mergeBase: string,
  headSha: string
): Promise<string[]> {
  const output = await gitOutput([
    'log',
    '--merges',
    '--format=%H',
    `${mergeBase}..${headSha}`,
  ]);
  return output ? output.split('\n').filter((s) => s.length > 0) : [];
}

/**
 * Returns `true` when `origin/<baseBranch>` contains commits not reachable
 * from `headSha`, i.e. the PR branch is behind the target branch.
 */
export async function isBehindBase(
  baseBranch: string,
  headSha: string
): Promise<boolean> {
  const output = await gitOutput([
    'log',
    '--oneline',
    `${headSha}..origin/${baseBranch}`,
  ]);
  return output.length > 0;
}
