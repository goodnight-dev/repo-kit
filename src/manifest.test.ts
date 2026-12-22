import { existsSync } from 'node:fs';
import path from 'node:path';
import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';

import type { Manifest } from './manifest.ts';
import {
  emptyManifest,
  formatManifest,
  manifestPath,
  parseManifest,
  readManifest,
  writeManifest,
} from './manifest.ts';
import { readText, temporaryRepository, writeText } from './testing.ts';

/** A git blob id, as the manifest records one. */
const blob = '1b0b656a889e9d912fe6588c3b878a4800a2e0a8';

/**
 * A manifest with every part filled in: values, stacks, and copies, one of
 * them different from its template for a reason.
 */
const manifest: Manifest = {
  // Out of order, as a hand-edited manifest can be. Copies are sorted by path,
  // and values by name, when the manifest is written.
  files: Object.fromEntries([
    [
      'LICENSE',
      {
        blob,
        reason: 'Licensed under Apache 2.0, as the project began.',
        template: 'LICENSE',
      },
    ],
    ['.editorconfig', { blob, template: '.editorconfig' }],
  ]),
  stacks: ['node', 'typescript'],
  values: Object.fromEntries([
    ['year', '2026'],
    ['holder', 'Ada Lovelace'],
  ]),
};

const formattedManifest = `{
  "version": 1,
  "values": {
    "holder": "Ada Lovelace",
    "year": "2026"
  },
  "stacks": ["node", "typescript"],
  "files": {
    ".editorconfig": {
      "template": ".editorconfig",
      "blob": "${blob}"
    },
    "LICENSE": {
      "template": "LICENSE",
      "blob": "${blob}",
      "reason": "Licensed under Apache 2.0, as the project began."
    }
  }
}
`;

describe('formatManifest', () => {
  it('writes the manifest with sorted values and copies', () => {
    expect(formatManifest(manifest)).toBe(formattedManifest);
  });

  it.each([
    ['a full manifest', manifest],
    ['an empty manifest', emptyManifest],
  ])('writes %s in the layout Prettier prints', async (_name, written) => {
    const file = path.join(import.meta.dirname, '..', manifestPath);
    const text = formatManifest(written);
    const options = await resolveConfig(file);

    await expect(format(text, { ...options, filepath: file })).resolves.toBe(
      text,
    );
  });

  it('writes the stacks sorted by name, each once', () => {
    expect(
      formatManifest({
        ...emptyManifest,
        stacks: ['typescript', 'node', 'typescript'],
      }),
    ).toContain('\n  "stacks": ["node", "typescript"],\n');
  });

  it('writes a manifest that reads back the same', () => {
    expect(parseManifest(formatManifest(manifest))).toStrictEqual({
      kind: 'read',
      manifest,
    });
  });
});

describe('parseManifest', () => {
  it('reads JSON in any layout', () => {
    expect(
      parseManifest(
        '{"files":{},"stacks":[],"values":{"holder":"Ada"},"version":1}',
      ),
    ).toStrictEqual({
      kind: 'read',
      manifest: { files: {}, stacks: [], values: { holder: 'Ada' } },
    });
  });

  it.each([
    ['{', 'is not valid JSON: '],
    ['[]', 'is not a JSON object'],
    ['{"version": 1, "file": {}}', 'has an unknown key, "file"'],
    ['{"files": {}, "stacks": [], "values": {}}', 'needs "version": 1'],
    [
      '{"files": {}, "stacks": [], "values": {}, "version": 2}',
      'is in format version 2, from a newer release of repo-kit',
    ],
    [
      '{"files": {}, "stacks": [], "values": {"year": 2026}, "version": 1}',
      'needs "values", an object of strings',
    ],
    [
      '{"files": {}, "stacks": "node", "values": {}, "version": 1}',
      'needs "stacks", a list of strings',
    ],
    [
      '{"files": {}, "stacks": ["node", "rust"], "values": {}, "version": 1}',
      'lists an unknown stack, "rust"',
    ],
    [
      '{"files": [], "stacks": [], "values": {}, "version": 1}',
      'needs "files", an object',
    ],
    [
      '{"files": {"LICENSE": "x"}, "stacks": [], "values": {}, "version": 1}',
      'records "LICENSE" as something other than an object',
    ],
    [
      `{"files": {"LICENSE": {"template": "LICENSE", "blob": "${blob}", "reson": "x"}}, "stacks": [], "values": {}, "version": 1}`,
      'has an unknown key, "reson", in the entry for "LICENSE"',
    ],
    [
      `{"files": {"LICENSE": {"blob": "${blob}"}}, "stacks": [], "values": {}, "version": 1}`,
      'has no template for "LICENSE"',
    ],
    [
      '{"files": {"LICENSE": {"template": "LICENSE", "blob": "abc"}}, "stacks": [], "values": {}, "version": 1}',
      'has no git blob id for "LICENSE"',
    ],
    [
      `{"files": {"LICENSE": {"template": "LICENSE", "blob": "${blob}", "reason": " "}}, "stacks": [], "values": {}, "version": 1}`,
      'has an empty reason for "LICENSE"',
    ],
  ])('rejects %s', (text, expected) => {
    const parsed = parseManifest(text);
    const message = parsed.kind === 'invalid' ? parsed.message : parsed.kind;

    expect(message.slice(0, expected.length)).toBe(expected);
  });
});

describe('readManifest and writeManifest', () => {
  it('reads nothing from a repository without a manifest', () => {
    expect(readManifest(temporaryRepository())).toStrictEqual({
      kind: 'missing',
    });
  });

  it('writes the manifest and its folder, and reads it back', () => {
    const root = temporaryRepository();
    writeManifest(root, manifest);

    expect(readText(root, manifestPath)).toBe(formattedManifest);
    expect(readManifest(root)).toStrictEqual({ kind: 'read', manifest });
  });

  it('reports a manifest it cannot read', () => {
    const root = temporaryRepository();
    writeManifest(root, emptyManifest);
    writeText(root, manifestPath, '[]\n');

    expect(existsSync(path.join(root, manifestPath))).toBe(true);
    expect(readManifest(root)).toStrictEqual({
      kind: 'invalid',
      message: 'is not a JSON object',
    });
  });
});
