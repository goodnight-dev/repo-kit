import { createHash } from 'node:crypto';

/**
 * The id git gives a file's text as a blob, which `git hash-object` prints: the
 * SHA-1 of a `blob <size>` header and the text. Line endings count as LF, the
 * way git stores a text file, so a checkout with CRLF endings reads the same.
 */
export function blobId(text: string): string {
  const content = Buffer.from(text.replaceAll('\r\n', '\n'), 'utf8');
  return createHash('sha1')
    .update(`blob ${String(content.byteLength)}\0`)
    .update(content)
    .digest('hex');
}
