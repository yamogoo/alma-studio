import {expect,it} from 'vitest';
import {defaultConfig,applySystemPreset} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/token-io';
import {resolveGeometryToken} from '../src/theme/editor/token-architecture';
import {elevationDepthPath,elevationShadow} from '../src/theme/editor/elevation';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareRegistry,resolvePackage} from '../src/theme/editor/dtcg/package';
import {flatten,resolveGraph} from '../src/theme/editor/dtcg/graph';

it('inherits semantic elevation depth from the active Foundation scale and exports real aliases',()=>{
  const draft=defaultConfig();
  applySystemPreset(draft,'alma-default');
  const config=normalizeEditorConfig(draft);
  const expected={low:'elevation/1',medium:'elevation/2',high:'elevation/4'};
  const soft=generateTokenDocument(config);
  config.foundations.elevation='strong';
  const strong=generateTokenDocument(config);
  for(const [level,reference] of Object.entries(expected)){
    const id=elevationDepthPath(level);
    expect(strong.components.find(token=>token.id===id)?.reference).toBe(reference);
    const value=strong.foundations.find(token=>token.name===reference)!.value;
    for(const density of ['default','compact','comfortable'] as const){
      expect(resolveGeometryToken(strong.components,strong.foundations,id,density)).toBe(value);
    }
    expect(value).toBeGreaterThan(resolveGeometryToken(soft.components,soft.foundations,id));
  }
  config.foundations.values={...config.foundations.values,'elevation/2':7};
  const registry=readRegistry(config);
  const prepared=prepareRegistry(registry,{prefix:'alma'});
  const name=prepared.names.byId.get(elevationDepthPath('medium'))!;
  const source=prepared.names.byId.get('elevation/2')!;
  const document=resolvePackage(prepared);
  expect(flatten(document).get(name)?.$value).toBe(`{${source}}`);
  expect(resolveGraph(document).get(name)?.$value).toEqual({value:7,unit:'px'});
  expect(elevationShadow(7,'#000000')).toBe('0 7px 21px #000000');
},30000);
