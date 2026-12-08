import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

import { blobId } from './blob.ts';

/**
The blob id git prints for a text, read from standard input as it is.
*/
function hashObject(text: string): string {
  return spawnSync('git', ['hash-object', '--stdin'], {
    encoding: 'utf8',
    input: text,
  }).stdout.trim();
}

describe('blobId', () => {
  it.each([
    '',
    'one line\n',
    'Copyright (c) 2026 Zoë Ångström\n',
    'no final newline',
  ])('matches git hash-object for %j', (text) => {
    expect(blobId(text)).toBe(hashObject(text));
  });

  it('reads CRLF line endings as LF', () => {
    expect(blobId('one\r\ntwo\r\n')).toBe(hashObject('one\ntwo\n'));
  });
});
