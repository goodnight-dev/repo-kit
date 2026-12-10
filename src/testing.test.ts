import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { git, readText, temporaryRepository } from './testing.ts';

const holder = 'Ada Lovelace';

describe('temporaryRepository', () => {
  it('keeps git in its own folder when GIT_DIR names another repository', () => {
    // A git hook that runs in a linked worktree sets GIT_DIR to the
    // repository of that worktree, and the tests can run in such a hook.
    const hooked = temporaryRepository();
    const hookedConfig = readText(hooked, '.git/config');
    vi.stubEnv('GIT_DIR', path.join(hooked, '.git'));

    const root = temporaryRepository();
    git(root, 'config', 'user.name', holder);

    expect(readText(hooked, '.git/config')).toBe(hookedConfig);
    expect(readText(root, '.git/config')).toContain(`name = ${holder}`);
  });
});
