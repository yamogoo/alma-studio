import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig,extendedRoleTokenPath,ALMA_INTERACTION_STATES,type ExtendedSemanticRole} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument,importTokenDocument} from '../src/theme/editor/tokenIo';
import {createColorMaterializer} from '../src/theme/colorMaterialization';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {contractCssName,registryCss} from '../src/theme/editor/dtcg/css';
import {prepareFigmaVariables} from '../src/theme/editor/dtcg/figma';
import {flatten} from '../src/theme/editor/dtcg/graph';

it('preserves custom role channels and independent opacity through generation and export',()=>{
 const draft=defaultConfig();applySystemPreset(draft,'alma-default');
 const legacy:ExtendedSemanticRole={id:'legacy',label:'Legacy',path:'chart/legacy',channels:['background'],interactive:false,statePattern:'alma-default',values:{background:{light:'neutral/100',dark:'neutral/900'}}};
 const role:ExtendedSemanticRole={id:'axis',label:'Chart axis',path:'chart/axis',channels:['background','foreground','border'],interactive:false,statePattern:'alma-default',values:{
  background:{light:'action/500',dark:'action/300',lightOpacityRef:'opacity/24',darkOpacityRef:'opacity/64'},
  foreground:{light:'neutral/950',dark:'neutral/50',lightOpacityRef:'opacity/80',darkOpacityRef:'opacity/92'},
  border:{light:'neutral/600',dark:'neutral/300',lightOpacityRef:'opacity/40',darkOpacityRef:'opacity/48'},
 }};
 const nested={...structuredClone(role),id:'axis-tone',path:'chart/axis/tone-1',interactive:true};
 draft.themes.extended.roles=[legacy,role,nested];
 const config=normalizeEditorConfig(draft),document=generateTokenDocument(config);
 expect(config.themes.extended.roles[0]).toEqual(legacy);
 expect(document.issues.filter(issue=>issue.severity==='error')).toEqual([]);
 const materializer=createColorMaterializer(document.theme.map(token=>({id:token.id,light:token.light.colorRef,dark:token.dark.colorRef,lightColorValue:token.light,darkColorValue:token.dark})),[...document.colors,...document.colorRoles],document.foundations,document.opacity);
 for(const channel of role.channels){
  if(channel==="effect")continue;
  for(const mode of ['light','dark'] as const){
   const expected=role.values[channel]![`${mode}OpacityRef`]!,alpha=Number(expected.split('/').at(-1))/100;
   const id=extendedRoleTokenPath(role,channel);
   expect(document.theme.find(token=>token.id===id)?.[mode].opacityRef).toBe(expected);
   expect(materializer.resolve(id,mode).a).toBeCloseTo(alpha);
   for(const state of ALMA_INTERACTION_STATES){
    const nestedId=extendedRoleTokenPath(nested,channel,state);
    expect(document.theme.find(token=>token.id===nestedId)?.[mode].opacityRef).toBe(expected);
    expect(materializer.resolve(nestedId,mode).a).toBeCloseTo(alpha);
   }
  }
 }
 const restored=importTokenDocument(JSON.stringify(document));
 expect(restored.themes.extended.roles).toEqual(config.themes.extended.roles);
 const background=extendedRoleTokenPath(role,'background'),registry=readRegistry(config);
 const css=registryCss(registry,{prefix:'alma'});
 expect(css).toContain(`${contractCssName(background,'color',config)}:`);
 const figma=prepareFigmaVariables(config),manifest=JSON.parse(figma.files['manifest.json']);
 const [collection,...segments]=manifest.variables[background].split('/');
 const lightFile=figma.collections.find(item=>item.name===collection)!.modes.find(mode=>mode.id==='light')!.file;
 expect(flatten(JSON.parse(figma.files[lightFile])).get(segments.join('.'))?.$value).toMatchObject({alpha:.24});
},30000);
