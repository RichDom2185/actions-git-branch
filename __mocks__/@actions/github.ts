/**
 * Manual Jest mock for @actions/github.
 * Provides a mutable context object that tests can configure per-test.
 */
export const context: { payload: Record<string, unknown> } = {
  payload: {},
};
