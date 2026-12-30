import {gradientsOf,editableGradients} from './gradientRegistry'
import { channelDefaults, roleProblem, transferRoleOverrides } from './appearanceChannels';
import { libraryId } from './backgroundLayers';
import { extendedRoleTokenPath, type ColorRoleToken, type ExtendedSemanticRole, type ExtensionGroup, type ThemeBuilderConfig } from './domain';
import { makeLayer } from './gradientSurface';
import { metaColorEntries, metaColorPath, metaColors, saveKeyColors, validMetaName } from './metaColors';
import { createEffect, effectRoot, metaEffects, saveEffect, type EffectType } from './metaEffects';
import { validateThemeColors } from './scopeColors';

export const tokenKinds = ['color', 'semantic', 'effect', 'gradient'] as const;
export type ThemeTokenKind = typeof tokenKinds[number];
export interface TokenDraft { kind: ThemeTokenKind; name: string; effect: EffectType }

export function groupContains(group: ExtensionGroup | undefined, kind: ThemeTokenKind, id: string) {
  return !group || group.tokens.includes(kind + ':' + id);
}

export function unlinkToken(config: ThemeBuilderConfig, kind: ThemeTokenKind, id: string) {
  for (const section of config.themes.extended.organization?.sections ?? []) {
    for (const group of section.groups) group.tokens = group.tokens.filter(key => key !== kind + ':' + id);
  }
}

export function tokenInventory(config: ThemeBuilderConfig) {
  return [
    ...metaColors(config).map(item => ({ key: 'color:' + item.name, label: item.label || item.name })),
    ...config.themes.extended.roles.map(item => ({ key: 'semantic:' + item.id, label: item.label })),
    ...Object.entries(metaEffects(config)).map(([id,item]) => ({ key: 'effect:' + id, label: item.label })),
    ...Object.entries(gradientsOf(config.themes) ?? {}).map(([id,item]) => ({ key: 'gradient:' + id, label: item.name })),
  ];
}

export function newRole(path: string, label: string): ExtendedSemanticRole {
  return { id: 'role-' + crypto.randomUUID(), path, label, channels: ['background'], interactive: false,
    statePattern: 'alma-default', values: { background: { ...channelDefaults.background } } };
}

export function accentTone(colors: readonly ColorRoleToken[], step: number) {
  return colors.find(item => item.name === 'accent/' + step)?.name ??
    colors.find(item => item.step === step)?.name ?? colors[0]?.name;
}

const slug = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

export function draftProblem(config: ThemeBuilderConfig, draft: TokenDraft) {
  const key = slug(draft.name);
  if (draft.kind === 'gradient') {
    return draft.name.split(/[/.]/).some(part => ['__proto__','constructor','prototype'].includes(part.trim().toLowerCase()))
      ? 'Choose a different gradient name.' : '';
  }
  if (draft.kind === 'semantic') return '';
  if (!key) return 'Enter a name.';
  if (!validMetaName(key) || key in Object.prototype || key === 'prototype')
    return 'Start with a letter and use letters, digits or hyphens.';
  const exists = draft.kind === 'color' ? config.themes.default?.meta?.color?.[key] : metaEffects(config)[draft.effect + '/' + key];
  return exists ? 'That name is already in use.' : '';
}

// Prepare and validate before entering the store's single undo transaction.
export function prepareToken(config: ThemeBuilderConfig, draft: TokenDraft, colors: readonly ColorRoleToken[],
  palette: readonly {name:string}[]) {
  const problem = draftProblem(config, draft);
  if (problem) throw Error(problem);
  const label = draft.name.trim(), key = slug(label);
  const { kind, effect } = draft;
  const result = (id: string, path: string, write: () => void) => ({
    path, commit(group?: ExtensionGroup) {
      write();
      group?.tokens.push(kind + ':' + id);
    },
  });
  if (kind === 'semantic') {
    const roles = config.themes.extended.roles;
    const base = libraryId(label, 'custom-role', {});
    const role = newRole(base, label);
    let index = 1;
    if (base === 'surface') role.path = 'surface-role';
    const stem = role.path;
    while (!role.label || roles.some(other => other.path === role.path) || roleProblem(roles, role)) {
      role.path = stem + '-' + index;
      role.label = label || 'Custom role ' + index;
      index++;
    }
    return result(role.id, extendedRoleTokenPath(role,'background'), () => roles.unshift(role));
  }
  if (!colors.length && kind!=='color' && !(kind === 'effect' && effect === 'blur')) throw Error('Assign color roles first.');
  if (kind === 'gradient') {
    const id = libraryId(label, 'gradient', gradientsOf(config.themes) ?? {});
    const name = label || id.replace('gradient','Gradient').replace('-', ' ');
    const layer = makeLayer([accentTone(colors,400), accentTone(colors,800)],135);
    return result(id, 'gradients/' + id, () => { editableGradients(config.themes)[id] = {name, layers:[layer]}; });
  }
  if (kind === 'effect') {
    const id = effect + '/' + key;
    const desired = effect === 'glow' ? 'accent/500' : 'neutral/900';
    const color = colors.find(item => item.name === desired)?.name ?? colors[0]?.name;
    return result(id, effectRoot + id, () => saveEffect(config,id,createEffect(effect,label,color)));
  }
  const rows = [...metaColors(config), {id:crypto.randomUUID(),name:key, label, light:'', dark:''}];
  const copy = JSON.parse(JSON.stringify(config)) as ThemeBuilderConfig;
  saveKeyColors(copy, rows);
  validateThemeColors(copy, colors, palette);
  return result(key, metaColorPath(key), () => saveKeyColors(config,rows));
}

/** Prepare a new authored identity and validate before entering editor history.
 * Fixed module roles and Product override slots do not own new identities. */
export function prepareColorCopy(config:ThemeBuilderConfig,kind:'color'|'semantic',id:string,
  colors:readonly ColorRoleToken[],palette:readonly {name:string}[]) {
 const clone=<T>(data:T):T=>JSON.parse(JSON.stringify(data))
 const roles=config.themes.extended.roles
 const keys=config.themes.default?.meta?.color
 const source=kind==='semantic'?roles.find(role=>role.id===id):undefined
 const key=kind==='color'&&keys&&Object.hasOwn(keys,id)?keys[id]:undefined
 if(!source&&!key)throw Error('Select an editable color definition.')
 const stem=(source?.path??id)+'-copy'
 const taken=(name:string)=>source?roles.some(r=>r.path===name):Object.hasOwn(keys!,name)
 let name=stem
 for(let n=2;taken(name);n++)name=stem+'-'+n
 const role=source&&{...clone(source),...{id:newRole(name,name).id,path:name,label:source.label+' copy'+name.slice(stem.length)}}
 if(role){
   // Channel IDs without an explicit override are derived from the new role ID.
   delete role.channelIds
   const error=roleProblem(roles,role)
   if(error)throw Error(error)
 }
 const nextId=role?.id??name
 function commit(target:ThemeBuilderConfig){
   if(role&&source){
     const list=target.themes.extended.roles
     if(list.some(r=>r.path===role.path||r.id===role.id))throw Error('Duplicate role')
     const pos=list.findIndex(r=>r.id===id)
     if(pos<0)throw Error('Missing role')
     transferRoleOverrides(target,list[pos],role,true)
     list.splice(pos+1,0,clone(role))
   }else if(key){
     const rows=target.themes.default!.meta!.color!
     if(!Object.hasOwn(rows,id)||Object.hasOwn(rows,name))throw Error('Color definitions changed')
     const entries=metaColorEntries(target).map(([name,value])=>({...value,name}))
     entries.splice(entries.findIndex(r=>r.name===id)+1,0,{
      ...clone(key),id:crypto.randomUUID(),name,label:(key.label||id)+' copy'+name.slice(stem.length),
      ...(key.fromSurface?{sourceName:key.sourceName??id}:{})
     })
     saveKeyColors(target,entries)
     for(const scope of target.themes.default?.scopes?.definitions??[]){
       if(scope.domain==='ui'&&Object.hasOwn(scope.values,id))scope.values[name]=scope.values[id]
     }
     for(const appearance of Object.values(target.axes?.appearance??{})){
       const alpha=appearance.opacityOverrides
       if(alpha&&Object.hasOwn(alpha,metaColorPath(id)))alpha[metaColorPath(name)]=alpha[metaColorPath(id)]
       const overrides=appearance.colorOverrides
       if(Object.hasOwn(overrides,metaColorPath(id)))overrides[metaColorPath(name)]=clone(overrides[metaColorPath(id)])
     }
   }
   for(const section of target.themes.extended.organization?.sections??[])for(const group of section.groups){
     const pos=group.tokens.indexOf(kind+':'+id)
     if(pos>=0)group.tokens.splice(pos+1,0,kind+':'+nextId)
   }
 }
 const draft=clone(config)
 commit(draft)
 validateThemeColors(draft,colors,palette)
 return {id:nextId,path:role?extendedRoleTokenPath(role,role.channels[0]):metaColorPath(name),commit:()=>commit(config)}
}
