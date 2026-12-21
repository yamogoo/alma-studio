import { dsPrefix } from '@alma-tokens/tokens/prefix';
import { SURFACE_MODEL_ROOT, semanticAxes } from '../../semanticPath';
import { contractCssName, cssName } from '../dtcg/css';
import { publicName } from '../dtcg/naming';
import { foundationMetadata } from '../dtcg/registry';
import type { useThemeBuilderStore } from '../store';
import { appearancePath } from '../tokenArchitecture';
import type { SpecimenDependency } from './resolveSpecimen';

type Generated = ReturnType<typeof useThemeBuilderStore>['generated'];

// Catalog examples run in an iframe. Only link declared CSS variables that
// have an exact public name in the project's generated token inventory.
export function catalogTokenPaths(generated: Generated) {
  const paths = new Map<string, string>();
  for (const token of generated.canonicalTheme) {
    const path = appearancePath(token);
    if (path.startsWith('theme/default/')) paths.set(contractCssName(path, 'color'), path);
  }
  for (const { id } of [...generated.components, ...generated.themeGeometry]) {
    if (id.startsWith('component/default/') || id.startsWith('theme/default/'))
      paths.set(contractCssName(id, 'sizing'), id);
  }
  for (const { name, kind } of generated.foundations) {
    const { metadata, type } = foundationMetadata(name, kind);
    if (type === 'dimension' && metadata.category === 'sizing')
      paths.set(cssName(publicName(metadata, { prefix: dsPrefix })), name);
  }
  return paths;
}

// A control may mix treatments or override individual channels. Only show a
// shared state matrix when all three root paints come from the same surface.
export function linkedSurface(dependencies: SpecimenDependency[]) {
  const paths = ['background', 'color', 'borderColor'].map(property =>
    dependencies.find(dep => dep.slot === 'root' && dep.property === property)?.chain
      .find(path => path.startsWith(SURFACE_MODEL_ROOT + '/')));
  const path = paths[0];
  if (!path || !semanticAxes(path).state) return;
  const prefix = path.slice(0, path.lastIndexOf('/'));
  if (!paths.every((value, index) => value === prefix + '/' + ['background', 'foreground', 'border'][index])) return;
  return path;
}
