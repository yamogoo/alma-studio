const MAX_DOCUMENT_BYTES = 64 * 1024 * 1024;
const MAX_DOCUMENT_DEPTH = 128;
const MAX_DOCUMENT_NODES = 2_000_000;
const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

function checkDocument(value: unknown, checkConfigKeys: boolean): void {
  let nodes = 0;
  function visit(current: unknown, depth: number): void {
    if (++nodes > MAX_DOCUMENT_NODES || depth > MAX_DOCUMENT_DEPTH) {
      throw new Error('Token document exceeds the supported complexity limit.');
    }
    if (typeof current === 'number' && !Number.isFinite(current)) {
      throw new Error('Token document contains a non-finite number.');
    }
    if (!current || typeof current !== 'object') return;
    for (const [key, child] of Object.entries(current)) {
      if (checkConfigKeys && unsafeKeys.has(key.trim().toLowerCase())) {
        throw new Error('Configuration contains an unsafe object key.');
      }
      if (checkConfigKeys && typeof child === 'string' &&
          /^(?:id|name|slug|path|modeId|collectionId)$/.test(key) &&
          child.split(/[/.]/).some(segment => unsafeKeys.has(segment.trim().toLowerCase()))) {
        throw new Error('Configuration contains an unsafe token identifier.');
      }
      visit(child, depth + 1);
    }
  }
  visit(value, 0);
}

/** Validate before recursive migrations can interpret caller-controlled keys. */
export function assertSafeEditableConfig(config: unknown): void {
  checkDocument(config, true);
}

export function parseTokenJson(raw: string): unknown {
  if (raw.length > MAX_DOCUMENT_BYTES) throw new Error('Token document exceeds the 64 MiB import limit.');
  const value: unknown = JSON.parse(raw);
  checkDocument(value, false);
  return value;
}

export async function readTokenFile(file: File): Promise<string> {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error('Token document exceeds the 64 MiB import limit.');
  return file.text();
}
