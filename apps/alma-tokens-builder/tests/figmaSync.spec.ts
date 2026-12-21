import {beforeAll,expect,it} from 'vitest';
import {applySystemPreset,defaultConfig,generateColors,generateColorRoles,type ThemeBuilderConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareRegistry,type PreparedPackage} from '../src/theme/editor/dtcg/package';
import {figmaTokens,pluginFiles} from '../src/theme/editor/dtcg/figmaTokens';
import {prepareFigmaSync} from '../src/theme/editor/dtcg/figmaSync';
import {flatten,put,resolveGraph,stableJson} from '../src/theme/editor/dtcg/graph';
import {validateDocument} from '../src/theme/editor/dtcg/validator';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';
import type {Document} from '../src/theme/editor/dtcg/types';

let config:ThemeBuilderConfig,prepared:PreparedPackage;
const id=SURFACE_MODEL_ROOT+'/intent/action/treatment/transparent/prominence/low/state/default/background';
const path=(id:string)=>prepared.names.byId.get(id)!;
const file=(doc:Document)=>[{name:'tokens.json',text:stableJson(doc)}];
beforeAll(()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 config=normalizeEditorConfig(draft);
 prepared=prepareRegistry(readRegistry(config,'srgb-linked'),{prefix:'alma'});
},60000);

it('keeps sRGB fill and alpha independently referenced in a valid standalone file',()=>{
 const result=figmaTokens(prepared,{appearance:'dark'});
 const token=flatten(result.document).get(path(id))!;
 expect(result.composed).toBeGreaterThan(0);
 expect(token.$value).toMatchObject({colorSpace:'srgb',components:[0,1,2].map(i=>({$ref:expect.stringContaining('/components/'+i)})),alpha:{$ref:expect.stringContaining('/opacity/')}});
 expect(validateDocument(result.document)).toEqual([]);
 expect(resolveGraph(result.document).get(path(id))?.$value).toMatchObject({alpha:.08});
 const review=prepareFigmaSync(config,file(result.document),{appearance:'dark'});
 expect(review.unchanged).toBe(result.count);
 expect(review.config).toEqual(JSON.parse(JSON.stringify(config)));
},60000);

it('round trips a full legacy manifest, including quantized alpha, without breaking aliases',()=>{
 const files=pluginFiles(prepared);
 const manifest=JSON.parse(files['manifest.json']);
 const light=flatten(JSON.parse(files[manifest.collections.Theme.modes.light[0]]));
 expect(light.get(path(id))?.$value).toMatch(/^#[0-9A-F]{6}14$/);
 expect(flatten(JSON.parse(files['Foundations.default.tokens.json'])).get(path('spacing/1'))?.$value).toMatch(/px$/);
 const result=prepareFigmaSync(config,Object.entries(files).map(([name,text])=>({name,text})));
 expect(result.skipped).toEqual([]);
 expect(result.changes).toEqual([]);
 expect(result.unchanged).toBe(prepared.tokens.length);
},60000);

it('merges selected values by public path and preserves the remaining editable config',()=>{
 const original=JSON.stringify(config);
 const palette=prepared.tokens.find(token=>token.metadata.family==='palette'&&token.metadata.property==='500')!.metadata.id;
 const doc:Document={custom:{extra:{$type:'color',$value:'#ABCDEF'}}};
 put(doc,path('spacing/1'),{$type:'dimension',$value:'7px'});
 put(doc,path(palette),{$type:'color',$value:'#123456'});
 put(doc,path('body-md/font-size'),{$type:'dimension',$value:{value:21,unit:'px'}});
 put(doc,path('platform/interaction/minTargetSize'),{$type:'number',$value:55});
 const review=prepareFigmaSync(config,file(doc),{platform:'mobile'});
 expect(review.skipped.map(row=>row.path)).toEqual(['custom.extra']);
 expect(review.changes).toHaveLength(4);
 expect(JSON.stringify(config)).toBe(original);
 const next=normalizeEditorConfig(review.config);
 expect(next.foundations.values?.['spacing/1']).toBe(7);
 expect(next.typography.calibration?.['body-md'].fontSize).toBe(21);
 expect(next.axes!.platform.mobile.minTargetSize).toBe(55);
 expect(next.axes!.platform.desktop).toEqual(config.axes!.platform.desktop);
 expect(generateColors(next.colors).find(color=>'colors/primitive/'+color.name===palette)?.hex).toBe('#123456');
},60000);

it('updates a composed color binding in one mode and retains the other mode',()=>{
 const doc:Document={};
 const token=flatten(figmaTokens(prepared,{appearance:'light'}).document).get(path(id))!;
 const alpha={$ref:'#/'+path('opacity/24').replaceAll('.','/')+'/$value'};
 put(doc,path(id),{...token,$value:{...token.$value as object,alpha}});
 const review=prepareFigmaSync(config,file(doc),{appearance:'light'});
 expect(review.changes).toHaveLength(1);
 expect(review.config.themes.componentOverrides?.find(item=>item.id===id)).toMatchObject({lightOpacityRef:'opacity/24',darkOrigin:'auto'});
},60000);

it('rejects invalid input, mismatched modes, duplicate bindings and cycles before applying',()=>{
 const doc:Document={};
 put(doc,path('spacing/1'),{$type:'dimension',$value:'{'+path('spacing/1')+'}'});
 expect(()=>prepareFigmaSync(config,file(doc))).toThrow(/Circular/);
 expect(()=>prepareFigmaSync(config,file({...doc,$extensions:{'org.alma.context':{appearance:'dark'}}}),{appearance:'light'})).toThrow(/Select appearance/);
 expect(()=>prepareFigmaSync(config,[...file(doc),{...file(doc)[0],name:'other.json'}])).toThrow(/Duplicate token/);
 expect(()=>prepareFigmaSync(config,[{name:'bad.json',text:'{"__proto__":{}}'}])).toThrow(/unsafe/);
},60000);

it('relinks a single role tone and reads an alpha-only edit from a plugin',()=>{
 const doc:Document={};
 const roles=generateColorRoles(config.colors);
 const role=roles.find(item=>item.step===500)!;
 const target=roles.find(item=>item.step===500&&item.sourceRef!==role.sourceRef)!;
 put(doc,path('colors/roles/'+role.name),{$type:'color',$value:'{'+path('colors/primitive/'+target.sourceRef)+'}'});
 const plugin=flatten(figmaTokens(prepared,{appearance:'light'},true).document);
 const color=String(plugin.get(path(id))!.$value);
 put(doc,path(id),{$type:'color',$value:color.slice(0,7)+'3D'});
 const review=prepareFigmaSync(config,file(doc),{appearance:'light'});
 expect(review.changes).toHaveLength(2);
 const updated=generateColorRoles(review.config.colors);
 const map=new Map(updated.map(row=>[row.name,row.sourceRef]));
 for(const row of roles)expect(map.get(row.name)).toBe(row===role?target.sourceRef:row.sourceRef);
 expect(review.config.themes.componentOverrides?.find(item=>item.id===id)?.lightOpacityRef).toBe('opacity/24');
},60000);
