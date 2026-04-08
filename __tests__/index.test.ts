import * as core from '@actions/core';
import * as exec from '@actions/exec';
import * as github from '@actions/github';
import * as checks from '../src/checks';
import { run } from '../src/index';

jest.mock('@actions/core');
jest.mock('@actions/exec');
// @actions/github is resolved to __mocks__/@actions/github.ts via moduleNameMapper.
// Its exported `context` object is mutable, so we can configure it per-test.
jest.mock('../src/checks');

const mockCore = core as jest.Mocked<typeof core>;
const mockExec = exec.exec as jest.MockedFunction<typeof exec.exec>;
const mockChecks = checks as jest.Mocked<typeof checks>;

/** Minimal pull_request payload shape used in tests. */
function prPayload(baseBranch = 'main', headSha = 'abc123') {
  return {
    pull_request: {
      base: { ref: baseBranch },
      head: { sha: headSha },
    },
  };
}

beforeEach(() => {
  // Default: no PR context
  (github.context as { payload: object }).payload = {};

  // Default input values match action.yml defaults
  mockCore.getBooleanInput.mockImplementation((name: string) => {
    if (name === 'allow_merge_commits') return true;
    if (name === 'ensure_up_to_date') return false;
    return false;
  });

  // git fetch succeeds
  mockExec.mockResolvedValue(0);

  // Default check results: no merge commits, up to date
  mockChecks.getMergeBase.mockResolvedValue('deadbeef');
  mockChecks.findMergeCommits.mockResolvedValue([]);
  mockChecks.isBehindBase.mockResolvedValue(false);
});

describe('run — non-PR context', () => {
  it('emits a warning and returns without failing when there is no PR payload', async () => {
    await run();
    expect(mockCore.warning).toHaveBeenCalledWith(expect.stringContaining('pull_request'));
    expect(mockCore.setFailed).not.toHaveBeenCalled();
  });
});

describe('run — allow_merge_commits', () => {
  beforeEach(() => {
    (github.context as { payload: object }).payload = prPayload();
  });

  it('does not check for merge commits when allow_merge_commits is true (default)', async () => {
    await run();
    expect(mockChecks.findMergeCommits).not.toHaveBeenCalled();
    expect(mockCore.setFailed).not.toHaveBeenCalled();
  });

  it('passes when allow_merge_commits is false and there are no merge commits', async () => {
    mockCore.getBooleanInput.mockImplementation((name: string) => {
      if (name === 'allow_merge_commits') return false;
      if (name === 'ensure_up_to_date') return false;
      return false;
    });
    mockChecks.findMergeCommits.mockResolvedValue([]);

    await run();

    expect(mockChecks.findMergeCommits).toHaveBeenCalled();
    expect(mockCore.setFailed).not.toHaveBeenCalled();
    expect(mockCore.setOutput).toHaveBeenCalledWith('merge_commits', '');
  });

  it('fails when allow_merge_commits is false and merge commits are present', async () => {
    mockCore.getBooleanInput.mockImplementation((name: string) => {
      if (name === 'allow_merge_commits') return false;
      if (name === 'ensure_up_to_date') return false;
      return false;
    });
    mockChecks.findMergeCommits.mockResolvedValue(['sha1', 'sha2']);

    await run();

    expect(mockCore.error).toHaveBeenCalledWith(expect.stringContaining('2 merge commit'));
    expect(mockCore.setFailed).toHaveBeenCalledWith(expect.stringContaining('branch protection checks failed'));
    expect(mockCore.setOutput).toHaveBeenCalledWith('merge_commits', 'sha1\nsha2');
  });
});

describe('run — ensure_up_to_date', () => {
  beforeEach(() => {
    (github.context as { payload: object }).payload = prPayload();
  });

  it('does not check up-to-date status when ensure_up_to_date is false (default)', async () => {
    await run();
    expect(mockChecks.isBehindBase).not.toHaveBeenCalled();
    expect(mockCore.setFailed).not.toHaveBeenCalled();
  });

  it('passes when ensure_up_to_date is true and branch is up to date', async () => {
    mockCore.getBooleanInput.mockImplementation((name: string) => {
      if (name === 'allow_merge_commits') return true;
      if (name === 'ensure_up_to_date') return true;
      return false;
    });
    mockChecks.isBehindBase.mockResolvedValue(false);

    await run();

    expect(mockChecks.isBehindBase).toHaveBeenCalled();
    expect(mockCore.setFailed).not.toHaveBeenCalled();
    expect(mockCore.setOutput).toHaveBeenCalledWith('is_up_to_date', 'true');
  });

  it('fails when ensure_up_to_date is true and branch is behind', async () => {
    mockCore.getBooleanInput.mockImplementation((name: string) => {
      if (name === 'allow_merge_commits') return true;
      if (name === 'ensure_up_to_date') return true;
      return false;
    });
    mockChecks.isBehindBase.mockResolvedValue(true);

    await run();

    expect(mockCore.error).toHaveBeenCalledWith(expect.stringContaining('behind'));
    expect(mockCore.setFailed).toHaveBeenCalledWith(expect.stringContaining('branch protection checks failed'));
    expect(mockCore.setOutput).toHaveBeenCalledWith('is_up_to_date', 'false');
  });
});

describe('run — combined checks', () => {
  beforeEach(() => {
    (github.context as { payload: object }).payload = prPayload();
    mockCore.getBooleanInput.mockImplementation((name: string) => {
      if (name === 'allow_merge_commits') return false;
      if (name === 'ensure_up_to_date') return true;
      return false;
    });
  });

  it('fails with a single setFailed call even when both checks fail', async () => {
    mockChecks.findMergeCommits.mockResolvedValue(['sha1']);
    mockChecks.isBehindBase.mockResolvedValue(true);

    await run();

    expect(mockCore.setFailed).toHaveBeenCalledTimes(1);
  });

  it('passes when both checks are enabled and both pass', async () => {
    mockChecks.findMergeCommits.mockResolvedValue([]);
    mockChecks.isBehindBase.mockResolvedValue(false);

    await run();

    expect(mockCore.setFailed).not.toHaveBeenCalled();
  });
});

describe('run — error handling', () => {
  beforeEach(() => {
    (github.context as { payload: object }).payload = prPayload();
  });

  it('calls setFailed with the error message when an unexpected error is thrown', async () => {
    mockExec.mockRejectedValueOnce(new Error('git fetch failed'));

    await run();

    expect(mockCore.setFailed).toHaveBeenCalledWith('git fetch failed');
  });

  it('calls setFailed with a generic message for non-Error throws', async () => {
    mockExec.mockRejectedValueOnce('string error');

    await run();

    expect(mockCore.setFailed).toHaveBeenCalledWith('An unexpected error occurred.');
  });
});
