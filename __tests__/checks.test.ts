import * as exec from '@actions/exec';
import { findMergeCommits, getMergeBase, gitOutput, isBehindBase } from '../src/checks';

jest.mock('@actions/exec');

const mockExec = exec.exec as jest.MockedFunction<typeof exec.exec>;

/** Helper: simulate exec writing `stdout` and returning exit code 0. */
function mockGitOutput(stdout: string): void {
  mockExec.mockImplementationOnce(async (_cmd, _args, options) => {
    options?.listeners?.stdout?.(Buffer.from(stdout));
    return 0;
  });
}

describe('gitOutput', () => {
  it('returns trimmed stdout from the command', async () => {
    mockGitOutput('  abc123\n');
    const result = await gitOutput(['rev-parse', 'HEAD']);
    expect(result).toBe('abc123');
    expect(mockExec).toHaveBeenCalledWith('git', ['rev-parse', 'HEAD'], expect.anything());
  });
});

describe('getMergeBase', () => {
  it('calls git merge-base with the correct arguments', async () => {
    mockGitOutput('deadbeef\n');
    const result = await getMergeBase('main', 'abc123');
    expect(result).toBe('deadbeef');
    expect(mockExec).toHaveBeenCalledWith(
      'git',
      ['merge-base', 'abc123', 'origin/main'],
      expect.anything()
    );
  });
});

describe('findMergeCommits', () => {
  it('returns an empty array when there are no merge commits', async () => {
    mockGitOutput('');
    const commits = await findMergeCommits('deadbeef', 'abc123');
    expect(commits).toEqual([]);
  });

  it('returns SHAs of merge commits found in the range', async () => {
    mockGitOutput('sha1\nsha2\nsha3\n');
    const commits = await findMergeCommits('deadbeef', 'abc123');
    expect(commits).toEqual(['sha1', 'sha2', 'sha3']);
    expect(mockExec).toHaveBeenCalledWith(
      'git',
      ['log', '--merges', '--format=%H', 'deadbeef..abc123'],
      expect.anything()
    );
  });

  it('filters out empty lines', async () => {
    mockGitOutput('sha1\n\nsha2\n');
    const commits = await findMergeCommits('deadbeef', 'abc123');
    expect(commits).toEqual(['sha1', 'sha2']);
  });
});

describe('isBehindBase', () => {
  it('returns false when there are no commits ahead of head on the base branch', async () => {
    mockGitOutput('');
    const behind = await isBehindBase('main', 'abc123');
    expect(behind).toBe(false);
    expect(mockExec).toHaveBeenCalledWith(
      'git',
      ['log', '--oneline', 'abc123..origin/main'],
      expect.anything()
    );
  });

  it('returns true when the base branch has commits not in head', async () => {
    mockGitOutput('cafebabe Fix a bug on main\n');
    const behind = await isBehindBase('main', 'abc123');
    expect(behind).toBe(true);
  });
});
