import * as core from '@actions/core';
import * as exec from '@actions/exec';
import * as github from '@actions/github';
import { findMergeCommits, getMergeBase, isBehindBase } from './checks';

/* exported for testing */
export async function run(): Promise<void> {
  try {
    const allowMergeCommits = core.getBooleanInput('allow_merge_commits');
    const ensureUpToDate = core.getBooleanInput('ensure_up_to_date');

    const context = github.context;

    if (!context.payload.pull_request) {
      core.warning(
        'This action is intended to run in a pull_request or pull_request_target ' +
          'workflow event. No pull request payload found — skipping all checks.'
      );
      return;
    }

    const baseBranch: string = context.payload.pull_request.base.ref;
    const headSha: string = context.payload.pull_request.head.sha;

    core.info(`Base branch : ${baseBranch}`);
    core.info(`Head SHA    : ${headSha}`);

    // Fetch the base branch so that origin/<baseBranch> is up to date.
    await exec.exec('git', ['fetch', '--no-tags', 'origin', baseBranch]);

    const mergeBase = await getMergeBase(baseBranch, headSha);
    core.info(`Merge base  : ${mergeBase}`);

    let failed = false;

    // ── Check: no merge commits ──────────────────────────────────────────────
    if (!allowMergeCommits) {
      core.info('Checking for merge commits in PR branch…');
      const mergeCommits = await findMergeCommits(mergeBase, headSha);
      core.setOutput('merge_commits', mergeCommits.join('\n'));

      if (mergeCommits.length > 0) {
        core.error(
          `Found ${mergeCommits.length} merge commit(s) in this PR branch:`
        );
        for (const sha of mergeCommits) {
          core.error(`  ${sha}`);
        }
        failed = true;
      } else {
        core.info('✓ No merge commits found.');
      }
    } else {
      core.setOutput('merge_commits', '');
    }

    // ── Check: branch is up to date ──────────────────────────────────────────
    if (ensureUpToDate) {
      core.info(`Checking whether PR branch is up to date with '${baseBranch}'…`);
      const behind = await isBehindBase(baseBranch, headSha);
      core.setOutput('is_up_to_date', String(!behind));

      if (behind) {
        core.error(
          `PR branch is behind '${baseBranch}'. ` +
            'Please merge or rebase the latest changes from the target branch.'
        );
        failed = true;
      } else {
        core.info('✓ Branch is up to date.');
      }
    } else {
      core.setOutput('is_up_to_date', 'true');
    }

    if (failed) {
      core.setFailed('One or more branch protection checks failed.');
    }
  } catch (error) {
    core.setFailed(
      error instanceof Error ? error.message : 'An unexpected error occurred.'
    );
  }
}

run();
