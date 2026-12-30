export const metaColorRoot = 'theme/default/meta/color/';
export const metaColorPath = (name: string) => metaColorRoot + name;
export const isMetaColor = (path: string) => path.startsWith(metaColorRoot) && !path.slice(metaColorRoot.length).includes('/');
// Both channels follow one key, including on reset, replacement and mode changes.
export const metaChannel = (keyPath:string, channel:'color'|'opacity') =>
  'meta/'+keyPath.slice(metaColorRoot.length)+'/'+channel;
export const validMetaName = (name: string) => typeof name === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name);


// Label edits leave the slug intact. Structural renames go through renameKeyColor.
export function keyColorReference(value:string) {
  const name=value.startsWith('theme.color.')?value.slice('theme.color.'.length):'';
  return validMetaName(name)?metaColorPath(name):value;
}

export function roleStep(reference:string) {
  if(/^seed\/[a-z0-9_-]+$/i.test(reference))return {kind:'original' as const,roleId:reference,stepId:''}
  if(/^scale\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/i.test(reference)){
    const at=reference.lastIndexOf('/')
    return {kind:'scaleStep' as const,roleId:reference.slice(0,at),stepId:reference.slice(at+1)}
  }
  const match=/^([a-z0-9_-]+(?:\/[a-z0-9_-]+)*)\/(\d+)$/i.exec(reference);
  if(!match || isMetaColor(reference)) throw Error('Expected a palette role and step · '+reference);
  return {kind:'roleStep' as const, roleId:match[1], stepId:match[2]};
}

/** Namespace eligibility only. The generated graph must also contain a color at this path. */
export function archetypeColorPath(path:string){
  return path.startsWith('theme/default/archetypes/')||path.startsWith('themes/extends/')
}

// Classic creates these channels after applying ordinary appearance bindings.
export function isClassicChannel(path:string){
  return path.includes('/inputSurface/')||path.includes('/itemSurface/')||path.endsWith('/foregroundLow')||path.endsWith('/borderSeparator')
}
