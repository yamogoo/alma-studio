import { normalizeTokenPath } from "./tokenPath";
import { CORE_TOKEN_TYPES, type CoreToken, type CoreTokenCollection, type CoreTokenType } from "./token.types";

const supportedTypes: ReadonlySet<unknown> = new Set(CORE_TOKEN_TYPES);

export function assertCoreTokenType(type: unknown): asserts type is CoreTokenType {
  if (!supportedTypes.has(type)) {
    throw new TypeError(`Unsupported core token type: "${String(type)}".`);
  }
}

export function normalizeToken(token: CoreToken): CoreToken {
  assertCoreTokenType(token.type);
  return {
    ...token,
    path: normalizeTokenPath(token.path),
    name: String(token.name).trim(),
  };
}

export function normalizeTokenCollection(
  collection: CoreTokenCollection,
): CoreTokenCollection {
  return {
    ...collection,
    tokens: collection.tokens.map(normalizeToken).filter((token) => token.name),
  };
}
