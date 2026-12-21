/**
 * Where a command writes: results to standard output, problems to standard
 * error.
 */
export interface Output {
  readonly stderr: (text: string) => void;
  readonly stdout: (text: string) => void;
}

/** The exit codes of the command. */
export const exitCode = {
  /**
   * The command could not do what was asked, or found a copy out of step with
   * its template. The reason follows on standard error.
   */
  failure: 1,
  /** The command did what was asked. */
  success: 0,
  /** The arguments were wrong. The usage follows on standard error. */
  usage: 2,
} as const;

/** What a command runs with. */
export interface Context {
  readonly output: Output;
  /**
   * The repository's root: the top of the git work tree the command started in,
   * or the directory it started in when that is not in one.
   */
  readonly root: string;
  /** The current year, as four digits. */
  readonly year: string;
}
