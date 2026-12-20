import type { CoreToken } from "./token.types";

export interface CoreTokenTreeNode {
  children: Array<{ key: string; node: CoreTokenTreeNode }>;
  tokens: CoreToken[];
}

export function createTokenTreeNode(): CoreTokenTreeNode {
  return {
    children: [],
    tokens: [],
  };
}

export function buildTokenTree(tokens: readonly CoreToken[]): CoreTokenTreeNode {
  const root = createTokenTreeNode();

  tokens.forEach((token) => {
    let current = root;

    token.path.forEach((segment) => {
      let entry = current.children.find((child) => child.key === segment);

      if (!entry) {
        entry = { key: segment, node: createTokenTreeNode() };
        current.children.push(entry);
      }

      current = entry.node;
    });

    current.tokens.push(token);
  });

  return root;
}

export function assignNestedValue(
  root: Record<string, unknown>,
  path: readonly string[],
  key: string,
  value: unknown,
): void {
  let current = root;

  path.forEach((segment) => {
    const existing = Object.hasOwn(current, segment) ? current[segment] : undefined;

    if (!isRecord(existing)) {
      Object.defineProperty(current, segment, { value: {}, enumerable: true, writable: true, configurable: true });
    }

    current = current[segment] as Record<string, unknown>;
  });

  Object.defineProperty(current, key, { value, enumerable: true, writable: true, configurable: true });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
