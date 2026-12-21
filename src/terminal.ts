import type { Interface } from 'node:readline/promises';

/** The terminal a command runs in, where it can ask a question. */
export interface Terminal {
  /**
   * Asks a question, and returns the line typed in answer. The answer is empty
   * when the input ends, or Ctrl-C is pressed, before a line is entered.
   */
  readonly ask: (question: string) => Promise<string>;
}

/**
 * A terminal that asks each question through a readline interface it opens for
 * the question, and closes once the question has its answer.
 */
export function terminalOf(open: () => Interface): Terminal {
  return {
    ask: async (question) => {
      const readline = open();
      const { promise: closed, resolve } = Promise.withResolvers<string>();
      // A question that is pending when its input ends never settles, so the
      // end of the input gives the empty answer.
      readline.once('close', () => {
        resolve('');
      });
      // At a terminal, readline takes Ctrl-C as input and emits SIGINT
      // without ending the process, so Ctrl-C closes the interface instead.
      readline.once('SIGINT', () => {
        readline.close();
      });
      try {
        return await Promise.race([readline.question(question), closed]);
      } finally {
        readline.close();
      }
    },
  };
}
