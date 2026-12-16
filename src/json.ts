import { readFileSync } from 'node:fs';

/**
An object read from JSON, by its keys.
*/
export type JsonObject = Readonly<Record<string, unknown>>;

/**
Whether a value read from JSON is an object: neither an array nor null.
*/
export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
The value a JSON file holds, or nothing when the file is missing or is not
valid JSON.
*/
export function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}
