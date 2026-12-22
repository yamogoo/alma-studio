import { semanticAxes, serializeTokenPath, SURFACE_MODEL_ROOT } from '../../semanticPath';

export function tokenLabel(path: string) {
  const compact = serializeTokenPath(path, false);
  return compact.replace(SURFACE_MODEL_ROOT + '/', '').replace(/^theme\/default\/(archetypes|control)\//, '')
    .replace(/^component\/default\/(archetypes|control|primitive)\//, '').split('/').join(' / ');
}

// Related choices differ at exactly one segment. Never synthesize a missing token.
export function tokenAxes(path: string, paths: readonly string[]) {
  const parts = path.split('/');
  const axes = semanticAxes(path);
  const positions = new Map<number, string>();
  for (const [axis, value] of Object.entries(axes)) {
    const index = parts.findIndex((part, i) => part === axis && parts[i + 1] === value);
    if (index >= 0) positions.set(index + 1, axis);
  }
  if (['background', 'foreground', 'border', 'icon'].includes(parts.at(-1)!)) positions.set(parts.length - 1, 'channel');
  if (parts.length === 2 && (/^\d+$/.test(parts[1]) || parts[1] === 'full')) positions.set(1, 'step');
  return [...positions].flatMap(([index, axis]) => {
    const prefix = parts.slice(0, index).join('/') + '/';
    const suffix = parts.slice(index + 1).join('/');
    const options = paths.flatMap(candidate => {
      if (!candidate.startsWith(prefix)) return [];
      const [value, ...rest] = candidate.slice(prefix.length).split('/');
      return rest.join('/') === suffix ? [{ value, path: candidate }] : [];
    });
    return options.length > 1 ? [{ axis, options }] : [];
  });
}

export function searchTerms(query: string) {
  return query.toLowerCase().split(/[\s/_-]+|(?<!\d)\.|\.(?!\d)/).filter(Boolean);
}
