import { format } from 'node:util';
import { afterAll, afterEach } from 'vitest';

/**
 * What the tests wrote to console.error and console.warn, and the warnings Node
 * emitted, since the last check.
 */
const written: string[] = [];

function recordConsole(method: 'error' | 'warn'): void {
  /* eslint-disable-next-line no-console -- The method records what a test
     writes, so the test fails instead of printing a warning nobody reads. */
  console[method] = (...data: readonly unknown[]): void => {
    written.push(`console.${method}: ${format(...data)}`);
  };
}

recordConsole('error');
recordConsole('warn');

// Node's own warnings, such as a deprecation, reach stderr without passing
// through the console a test file sees, so they are caught as events.
process.on('warning', (warning) => {
  written.push(`${warning.name}: ${warning.message}`);
});

/**
 * Fails the test that wrote a warning, or the test file when a warning came
 * outside any test. A try/catch in the code under test cannot hide it, since
 * the check runs after the test.
 */
function failOnWarnings(): void {
  if (written.length === 0) {
    return;
  }
  const text = written.join('\n');
  written.length = 0;
  throw new Error(`A warning was written:\n${text}`);
}

afterEach(failOnWarnings);
afterAll(failOnWarnings);
