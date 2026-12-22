import { expect, it } from 'vitest';
import { ALMA_MODULES_ROOT, almaCodeRoleSchema, applySystemPreset, defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { initialize } from '../src/theme/editor/engine/project';
import { scopeRegistry, syntaxWarnings } from '../src/theme/editor/scopeColors';
import { emptyScopes } from '../src/theme/editor/themeScopes';
import { readRegistry } from '../src/theme/editor/dtcg/registry';
import { generateTokenDocument, importTokenDocument } from '../src/theme/editor/tokenIo';
import { contractCssName } from '../src/theme/editor/dtcg/css';
import { readFileSync } from 'node:fs';

it('shares canonical Code Colors across runtime themes and retains independent authored overrides',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 config.themes.modules.code.enabled=true;
 config.themes.modules.code.overrides={'code/syntax/keyword':{light:'danger/700',dark:'success/300'}};
 const document=generateTokenDocument(config);
 const runtime=readFileSync(new URL('../../../packages/tokens/scss/runtime/vueProfile.source.scss',import.meta.url),'utf8');
 for(const role of almaCodeRoleSchema){
  const path=`${ALMA_MODULES_ROOT}/${role.id}`;
  expect(document.theme.find(token=>token.id===path),path).toBeDefined();
  const name=contractCssName(path,'color',config).replace('--alma-','--#{$prefix}-');
  expect(runtime.split(`${name}:`).length-1,name).toBe(2);
 }
 const keyword=document.theme.find(token=>token.id===`${ALMA_MODULES_ROOT}/code/syntax/keyword`)!;
 expect(keyword.light.colorRef).toBe('danger/700');
 expect(keyword.dark.colorRef).toBe('success/300');
 config.themes.modules.code.enabled=false;
 expect(generateTokenDocument(config).theme.some(token=>token.id.startsWith(`${ALMA_MODULES_ROOT}/code/`))).toBe(false);
 expect(config.themes.modules.code.overrides['code/syntax/keyword']?.dark).toBe('success/300');
},15000);

it('migrates authored Code Colors once without re-enabling a disabled Alma module',()=>{
 const legacy=defaultConfig();
 applySystemPreset(legacy,'alma-default');
 const code={enabled:false,overrides:{'code/syntax/keyword':{light:'danger/700',dark:'success/300'}}};
 Reflect.deleteProperty(legacy.themes,'modules');
 Object.assign(legacy.themes.extended,{code});
 legacy.themes.contrast={pairs:[{id:'custom',foreground:'themes/extends/code/syntax/keyword',
  background:'themes/extends/code/surface/background',kind:'text'}],backdrops:{}};
 const {config,migrated}=initialize({draft:{version:2,config:legacy}});
 expect(migrated).toBe(true);
 expect(config.themes.extended).not.toHaveProperty('code');
 expect(config.themes.modules).toEqual({version:1,code});
 expect(config.themes.contrast?.pairs[0].foreground).toBe('theme/modules/code/syntax/keyword');
 expect(initialize({draft:{version:2,config}}).config.themes.modules.code).toEqual(code);
 expect(legacy.themes.extended).toHaveProperty('code',code);
});

it('omits removed roles from generated tokens, contrast, scope colors and exports while retaining child edits',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 const key='code/syntax/keyword',bg='code/surface/background';
 const scopes=emptyScopes();
 scopes.definitions.push({id:'ocean',name:'Ocean',domain:'syntax',values:{[key]:'danger/700'}});
 (config.themes.default??={}).scopes=scopes;
 config.themes.modules.code.removed=[key,bg];
 config.themes.contrast={pairs:[{id:'custom',foreground:'theme/modules/'+key,
  background:'theme/modules/'+bg,kind:'text'}],backdrops:{}};
 const document=generateTokenDocument(config);
 const ids=document.theme.map(token=>token.id);
 expect(ids).toContain('theme/modules/code/syntax/comment');
 expect(ids.some(id=>id.startsWith('themes/extends/code/'))).toBe(false);
 for(const role of [key,bg])expect(ids).not.toContain('theme/modules/'+role);
 expect(document.contrast.some(pair=>pair.background==='theme/modules/'+bg)).toBe(false);
 const registry=readRegistry(config,'oklch',{appearanceIds:['light','alma-frost-dark']});
 expect(registry.tokens.some(token=>token.metadata.id==='theme/modules/'+key)).toBe(false);
 const restored=importTokenDocument(JSON.stringify(document));
 expect(restored.themes.modules).toEqual(config.themes.modules);
 expect(restored.themes.contrast?.pairs).toEqual(config.themes.contrast.pairs);
 const colors=[...document.colors,...document.colorRoles];
 function child(){
  const registry=scopeRegistry(restored,colors);
  return registry.values(registry.lookup('syntax','ocean'));
 }
 expect(child()[key]).toBeUndefined();
 expect(syntaxWarnings(child(),new Map(colors.map(row=>[row.name,row.hex])),4.5)).toEqual([]);
 restored.themes.modules.code.enabled=false;
 expect(child()).toEqual({});
 restored.themes.modules.code.enabled=true;
 delete restored.themes.modules.code.removed;
 expect(child()[key]).toEqual({ref:'danger/700',from:'ocean'});
},30000);
