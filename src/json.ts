import { readFileSync } from 'node:fs';

/**
 * An object read from JSON, by its keys. `JSON.parse` makes only plain objects,
 * so
 * `isRecord` from `@goodnight-dev/predicate` tells one from an array or `null`.
 */
export type JsonObject = Readonly<Record<string, unknown>>;

/**
 * The value a JSON file holds, or nothing when the file is missing or is not
 * valid JSON.
 */
export function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}
